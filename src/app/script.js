// DOM Elements
const centerButton = document.getElementById('centerButton');
const radialContainer = document.querySelector('.radial-button-container');
const actionButtons = document.querySelectorAll('.action-button');
const modalOverlay = document.getElementById('modalOverlay');
const uploadModal = document.getElementById('uploadModal');
const closeModal = document.getElementById('closeModal');
const cancelButton = document.getElementById('cancelButton');
const uploadForm = document.getElementById('uploadForm');
const fileInput = document.getElementById('fileInput');
const uploadArea = document.getElementById('uploadArea');
const uploadContent = document.getElementById('uploadContent');
const selectedFile = document.getElementById('selectedFile');
const fileName = document.getElementById('fileName');
const submitButton = document.getElementById('submitButton');

// State
let hoverTimeout = null;
let longPressTimeout = null;
let isTouchHolding = false;
let selectedFileData = null;

// Center Button Click - Open Modal
centerButton.addEventListener('click', (e) => {
  if (!isTouchHolding) {
    openModal();
  }
});

// Touch and Hold for Mobile
centerButton.addEventListener('touchstart', (e) => {
  e.preventDefault();
  
  longPressTimeout = setTimeout(() => {
    isTouchHolding = true;
    radialContainer.classList.add('expanded');
  }, 300);
});

centerButton.addEventListener('touchend', (e) => {
  if (longPressTimeout) {
    clearTimeout(longPressTimeout);
  }
  
  if (!isTouchHolding) {
    openModal();
  }
  
  isTouchHolding = false;
  radialContainer.classList.remove('expanded');
});

centerButton.addEventListener('touchmove', () => {
  if (longPressTimeout) {
    clearTimeout(longPressTimeout);
  }
});

// Action Button Clicks
actionButtons.forEach(button => {
  button.addEventListener('click', () => {
    const action = button.dataset.action;
    console.log('Action triggered:', action);
    
    if (action === 'upload') {
      openModal();
    } else if (action === 'home') {
      alert('Navigate to Dashboard');
    } else if (action === 'search') {
      alert('Navigate to Repository');
    } else if (action === 'profile') {
      alert('Navigate to Profile');
    }
  });
});

// Modal Functions
function openModal() {
  modalOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModalFunc() {
  modalOverlay.classList.remove('active');
  document.body.style.overflow = '';
  resetForm();
}

closeModal.addEventListener('click', closeModalFunc);
cancelButton.addEventListener('click', closeModalFunc);

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) {
    closeModalFunc();
  }
});

// File Upload Handlers
fileInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files[0]) {
    handleFileSelect(e.target.files[0]);
  }
});

// Drag and Drop
uploadArea.addEventListener('dragenter', (e) => {
  e.preventDefault();
  e.stopPropagation();
  uploadArea.classList.add('drag-active');
});

uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  e.stopPropagation();
  uploadArea.classList.add('drag-active');
});

uploadArea.addEventListener('dragleave', (e) => {
  e.preventDefault();
  e.stopPropagation();
  uploadArea.classList.remove('drag-active');
});

uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  e.stopPropagation();
  uploadArea.classList.remove('drag-active');
  
  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleFileSelect(e.dataTransfer.files[0]);
  }
});

function handleFileSelect(file) {
  selectedFileData = file;
  fileName.textContent = file.name;
  uploadContent.style.display = 'none';
  selectedFile.style.display = 'flex';
  submitButton.disabled = false;
}

// Form Submit
uploadForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const docTitle = document.getElementById('docTitle').value;
  const docCategory = document.getElementById('docCategory').value;
  
  console.log('Uploading file:', {
    file: selectedFileData,
    title: docTitle,
    category: docCategory
  });
  
  // Simulate upload
  alert(`Document "${selectedFileData.name}" uploaded successfully!`);
  closeModalFunc();
});

function resetForm() {
  uploadForm.reset();
  selectedFileData = null;
  uploadContent.style.display = 'block';
  selectedFile.style.display = 'none';
  submitButton.disabled = true;
}
