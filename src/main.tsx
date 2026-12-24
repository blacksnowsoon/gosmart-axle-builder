import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      onSave={(payload) => {
        // Integration point for the real Go-Smart gate:
        // forward `payload` (legacy field names preserved) to the host system here.
        console.info('[GoSmart Gate] payload saved:', payload);
      }}
    />
  </StrictMode>,
);
