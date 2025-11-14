import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import '@/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  // O <React.StrictMode> foi removido daqui para evitar o aviso
  <App />
);