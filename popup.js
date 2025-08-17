class ContactManager {
  constructor() {
    this.collections = [];
    this.contacts = [];
    this.currentCollectionId = null;
    this.init();
  }

  autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    const minHeight = 80; // Minimum height in pixels
    const newHeight = Math.max(textarea.scrollHeight, minHeight);
    textarea.style.height = newHeight + 'px';
  }

  async init() {
    await this.loadData();
    this.bindEvents();
    this.render();
  }

  async loadData() {
    const data = await chrome.storage.sync.get(['collections', 'contacts']);
    this.collections = data.collections || [];
    this.contacts = data.contacts || [];
  }

  async saveData() {
    await chrome.storage.sync.set({
      collections: this.collections,
      contacts: this.contacts
    });
  }

  bindEvents() {
    document.getElementById('saveCollectionBtn').addEventListener('click', () => {
      this.saveCollection();
    });



    // Add collection link
    document.getElementById('add-collection-link').addEventListener('click', () => {
      this.showCollectionForm();
    });

    // Collection name input - Enter and Cmd+Enter support
    const collectionNameInput = document.getElementById('collection-name');
    collectionNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || (e.metaKey && e.key === 'Enter')) {
        e.preventDefault();
        this.saveCollection();
      } else if (e.key === 'Escape') {
        this.hideCollectionForm();
      }
    });
  }

  showCollectionForm() {
    const form = document.getElementById('collection-form');
    const link = document.getElementById('add-collection-link');
    
    // Hide the add collection link and show the form
    link.classList.add('hidden');
    form.classList.remove('hidden');
    document.getElementById('collection-name').focus();
  }

  hideCollectionForm() {
    const form = document.getElementById('collection-form');
    const link = document.getElementById('add-collection-link');
    
    // Hide the form and show the add collection link
    form.classList.add('hidden');
    link.classList.remove('hidden');
    document.getElementById('collection-name').value = '';
  }

  showAddContactForm(collectionId) {
    // Close any open edit forms first
    this.closeAllEditForms();
    this.closeAllAddContactForms();
    
    const addSection = document.getElementById(`add-contacts-${collectionId}`);
    if (addSection) {
      addSection.classList.remove('hidden');
      
      setTimeout(() => {
        const textarea = document.getElementById(`add-emails-${collectionId}`);
        if (textarea) {
          textarea.classList.remove('hidden');
          textarea.style.display = 'block';
          textarea.style.width = '100%';
          textarea.style.minHeight = '80px';
          textarea.style.height = '80px';
          textarea.style.visibility = 'visible';
          textarea.style.opacity = '1';
          textarea.focus();
          this.autoResizeTextarea(textarea);
        }
      }, 0);
    }
  }

  hideAddContactForm(collectionId) {
    const addSection = document.getElementById(`add-contacts-${collectionId}`);
    if (addSection) {
      addSection.classList.add('hidden');
      const textarea = document.getElementById(`add-emails-${collectionId}`);
      if (textarea) {
        textarea.value = '';
      }
    }
  }

  closeAllAddContactForms() {
    const addSections = document.querySelectorAll('[id^="add-contacts-"]');
    addSections.forEach(section => {
      section.classList.add('hidden');
    });
  }

  async saveCollection() {
    const name = document.getElementById('collection-name').value.trim();
    if (!name) return;

    const collection = {
      id: Date.now().toString(),
      name: name
    };

    this.collections.push(collection);
    await this.saveData();
    this.hideCollectionForm();
    this.render();
  }

  parseEmails(text) {
    const emails = [];

    // Split by various delimiters: newlines, commas, semicolons, spaces
    const parts = text.split(/[\n\r,;\s]+/).filter(part => part.trim());

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;

      // Check if it's in "Name <email>" format
      const match = trimmed.match(/^.*?<([^>]+)>$/);
      if (match) {
        const email = match[1].trim();
        if (this.isValidEmail(email)) {
          emails.push(email);
        }
      } else {
        // Check if it's a plain email
        if (this.isValidEmail(trimmed)) {
          emails.push(trimmed);
        }
      }
    }

    return [...new Set(emails)]; // Remove duplicates
  }

  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  async saveAddedContacts(collectionId) {
    const emailsText = document.getElementById(`add-emails-${collectionId}`).value.trim();

    if (!collectionId || !emailsText) return;

    const emails = this.parseEmails(emailsText);

    if (emails.length === 0) return;

    // Add all parsed emails as separate contacts
    for (const email of emails) {
      const contact = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        collectionId: collectionId,
        email: email
      };
      this.contacts.push(contact);
    }

    await this.saveData();
    this.hideAddContactForm(collectionId);
    this.render();
  }

  async deleteCollection(collectionId) {
    this.collections = this.collections.filter(c => c.id !== collectionId);
    this.contacts = this.contacts.filter(c => c.collectionId !== collectionId);
    await this.saveData();
    this.render();
  }

  async deleteContact(contactId) {
    this.contacts = this.contacts.filter(c => c.id !== contactId);
    await this.saveData();
    this.render();
  }

  getContactsForCollection(collectionId) {
    return this.contacts.filter(contact => contact.collectionId === collectionId);
  }

  toggleEditMode(collectionId) {
    const editSection = document.getElementById(`edit-${collectionId}`);
    
    if (!editSection) {
      return;
    }
    
    if (editSection.classList.contains('hidden')) {
      // Close add contact forms and other edit forms before opening this one
      this.closeAllAddContactForms();
      this.closeAllEditFormsExcept(collectionId);
      
      // Remove hidden class from edit section
      editSection.classList.remove('hidden');
      
      // Auto-resize textarea when expanding
      setTimeout(() => {
        const textarea = document.getElementById(`edit-emails-${collectionId}`);
        const nameInput = document.getElementById(`edit-name-${collectionId}`);
        
        if (textarea) {
          // Remove hidden class from textarea if it has it
          textarea.classList.remove('hidden');
          
          // Force visibility with explicit styles
          textarea.style.display = 'block';
          textarea.style.width = '100%';
          textarea.style.minHeight = '80px';
          textarea.style.height = '80px';
          textarea.style.visibility = 'visible';
          textarea.style.opacity = '1';
          this.autoResizeTextarea(textarea);
        }
        
        if (nameInput) {
          // Remove hidden class from name input if it has it
          nameInput.classList.remove('hidden');
          
          // Force visibility with explicit styles
          nameInput.style.display = 'block';
          nameInput.style.width = '100%';
          nameInput.style.visibility = 'visible';
          nameInput.style.opacity = '1';
        }
      }, 0);
    } else {
      editSection.classList.add('hidden');
    }
  }

  closeAllEditForms() {
    // Close all edit sections
    const editSections = document.querySelectorAll('[id^="edit-"]');
    editSections.forEach(section => {
      section.classList.add('hidden');
    });
  }

  closeAllEditFormsExcept(exceptCollectionId) {
    // Close all edit sections except the one we're opening
    const editSections = document.querySelectorAll('[id^="edit-"]');
    editSections.forEach(section => {
      if (section.id !== `edit-${exceptCollectionId}`) {
        section.classList.add('hidden');
      }
    });
  }

  async saveEditedEmails(collectionId) {
    const newName = document.getElementById(`edit-name-${collectionId}`).value.trim();
    const emailsText = document.getElementById(`edit-emails-${collectionId}`).value.trim();
    const emails = this.parseEmails(emailsText);

    // Update collection name if provided
    if (newName) {
      const collection = this.collections.find(c => c.id === collectionId);
      if (collection) {
        collection.name = newName;
      }
    }

    // Remove all existing contacts for this collection
    this.contacts = this.contacts.filter(contact => contact.collectionId !== collectionId);

    // Add new contacts
    for (const email of emails) {
      const contact = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        collectionId: collectionId,
        email: email
      };
      this.contacts.push(contact);
    }

    await this.saveData();
    this.toggleEditMode(collectionId);
    this.render();
  }

  async copyEmailsToClipboard(collectionId) {
    // Ensure we have the latest data
    await this.loadData();

    // Get fresh contacts from current state
    const contacts = this.getContactsForCollection(collectionId);
    const emails = contacts.map(contact => contact.email).join(' ');

    try {
      await navigator.clipboard.writeText(emails);
      // Use fresh contacts for toaster display
      this.showToaster(contacts.length, contacts.map(contact => contact.email));
    } catch (err) {
      console.error('Failed to copy emails:', err);
    }
  }

  showToaster(count, emails) {
    const toaster = document.getElementById('toaster');
    const title = document.getElementById('toaster-title');
    const emailsDiv = document.getElementById('toaster-emails');

    title.textContent = `${count} contact${count !== 1 ? 's' : ''} copied to clipboard`;

    // Sort emails alphabetically
    const sortedEmails = [...emails].sort();

    if (count <= 9) {
      emailsDiv.innerHTML = sortedEmails.map(email => `<div>${email}</div>`).join('');
    } else {
      emailsDiv.textContent = sortedEmails.join(', ');
    }

    // Temporarily expand body height to accommodate toaster
    const body = document.body;
    const originalHeight = body.style.minHeight;
    const toasterHeight = count < 10 ? 120 + (count * 15) : 120; // Dynamic height for lists
    body.style.minHeight = `${Math.max(body.scrollHeight, toasterHeight + 20)}px`;

    toaster.classList.add('toaster--show');

    setTimeout(() => {
      toaster.classList.remove('toaster--show');
      // Restore original height after animation
      setTimeout(() => {
        body.style.minHeight = originalHeight;
      }, 300);
    }, 3000);
  }

  render() {
    const container = document.getElementById('collections-container');
    const emptyState = document.getElementById('empty-state');

    if (this.collections.length === 0) {
      emptyState.classList.remove('hidden');
      // Clear any collection elements, but keep the empty state
      const collections = container.querySelectorAll('.collection');
      collections.forEach(collection => collection.remove());
      return;
    }

    // Hide empty state and clear container
    emptyState.classList.add('hidden');
    const collections = container.querySelectorAll('.collection');
    collections.forEach(collection => collection.remove());

    this.collections.forEach(collection => {
      const contacts = this.getContactsForCollection(collection.id);
      const collectionEl = this.createCollectionElement(collection, contacts);
      container.appendChild(collectionEl);
    });
  }

  createCollectionElement(collection, contacts) {
    const div = document.createElement('div');
    div.className = 'collection';
    div.setAttribute('data-collection-id', collection.id);

    div.innerHTML = `
      <div class="collection__header">
        <div>
          <div class="collection__name">
            ${collection.name}
            <span class="collection__name-badge">${contacts.length}</span>
          </div>
        </div>
        <div class="collection__actions">
          <button class="button button--icon button--icon--add" title="Add Contact">
            <svg viewBox="0 0 24 24">
              <path d="M12 2C13.1 2 14 2.9 14 4V10H20C21.1 10 22 10.9 22 12C22 13.1 21.1 14 20 14H14V20C14 21.1 13.1 22 12 22C10.9 22 10 21.1 10 20V14H4C2.9 14 2 13.1 2 12C2 10.9 2.9 10 4 10H10V4C10 2.9 10.9 2 12 2Z"/>
            </svg>
          </button>
          <button class="button button--icon button--icon--edit" title="Edit Collection">
            <svg viewBox="0 0 24 24">
              <path d="M3 17.25V21H6.75L17.81 9.94L14.06 6.19L3 17.25ZM20.71 7.04C21.1 6.65 21.1 6.02 20.71 5.63L18.37 3.29C17.98 2.9 17.35 2.9 16.96 3.29L15.13 5.12L18.88 8.87L20.71 7.04Z"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="collection__edit hidden" id="edit-${collection.id}">
        <div class="collection__edit-group">
          <label class="form__label" for="edit-name-${collection.id}">Collection Name</label>
          <input class="form__input" type="text" id="edit-name-${collection.id}" value="${collection.name}" placeholder="Collection name">
        </div>
        <div class="collection__edit-group">
          <label class="form__label" for="edit-emails-${collection.id}">Edit Emails</label>
          <textarea class="form__input" id="edit-emails-${collection.id}" rows="4" placeholder="Paste emails here:
name@example.com
John Doe <john@example.com>
user1@test.com, user2@test.com">${contacts.map(contact => contact.email).sort().join('\n')}</textarea>
        </div>
        <div class="collection__edit-actions">
          <button class="button button--danger delete-collection-btn">Delete</button>
          <div style="margin-left: auto; display: flex; gap: 8px;">
            <button class="button cancel-edit-btn">Cancel</button>
            <button class="button button--primary save-edit-btn">Save</button>
          </div>
        </div>
      </div>
      <div class="collection__edit hidden" id="add-contacts-${collection.id}">
        <div class="collection__edit-group">
          <label class="form__label" for="add-emails-${collection.id}">Email Addresses</label>
          <textarea class="form__input" id="add-emails-${collection.id}" rows="4" placeholder="Paste emails here:
name@example.com
John Doe <john@example.com>
user1@test.com, user2@test.com"></textarea>
        </div>
        <div class="collection__edit-actions">
          <div style="margin-left: auto; display: flex; gap: 8px;">
            <button class="button cancel-add-btn">Cancel</button>
            <button class="button button--primary save-add-btn">Add</button>
          </div>
        </div>
      </div>
    `;

    // Add event listeners
    const addContactBtn = div.querySelector('.button--icon--add');
    addContactBtn.addEventListener('click', () => {
      this.showAddContactForm(collection.id);
    });

    const collectionName = div.querySelector('.collection__name');
    collectionName.addEventListener('click', () => {
      this.copyEmailsToClipboard(collection.id);
    });

    const editCollectionBtn = div.querySelector('.button--icon--edit');
    editCollectionBtn.addEventListener('click', () => {
      this.toggleEditMode(collection.id);
    });

    const deleteCollectionBtn = div.querySelector('.delete-collection-btn');
    deleteCollectionBtn.addEventListener('click', () => {
      this.deleteCollection(collection.id);
    });

    const cancelEditBtn = div.querySelector('.cancel-edit-btn');
    cancelEditBtn.addEventListener('click', () => {
      this.toggleEditMode(collection.id);
    });

    const saveEditBtn = div.querySelector('.save-edit-btn');
    saveEditBtn.addEventListener('click', () => {
      this.saveEditedEmails(collection.id);
    });

    const cancelAddBtn = div.querySelector('.cancel-add-btn');
    cancelAddBtn.addEventListener('click', () => {
      this.hideAddContactForm(collection.id);
    });

    const saveAddBtn = div.querySelector('.save-add-btn');
    saveAddBtn.addEventListener('click', () => {
      this.saveAddedContacts(collection.id);
    });

    // Auto-resize textareas
    const editEmailsTextarea = div.querySelector(`#edit-emails-${collection.id}`);
    if (editEmailsTextarea) {
      // Initial resize after DOM is ready
      setTimeout(() => {
        this.autoResizeTextarea(editEmailsTextarea);
      }, 0);

      editEmailsTextarea.addEventListener('input', () => {
        this.autoResizeTextarea(editEmailsTextarea);
      });
    }

    const addEmailsTextarea = div.querySelector(`#add-emails-${collection.id}`);
    if (addEmailsTextarea) {
      addEmailsTextarea.addEventListener('input', () => {
        this.autoResizeTextarea(addEmailsTextarea);
      });
    }

    return div;
  }
}

const contactManager = new ContactManager();