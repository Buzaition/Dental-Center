import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import './prototype/prototype.css';

import { createRoot } from 'react-dom/client';
import { PrototypeApp } from './prototype/app';
import { PrototypeProvider } from './prototype/context';
import { createMockService } from './prototype/repository';

const root = document.getElementById('root');
if (!root) throw new Error('Prototype root missing.');

const service = createMockService({
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});
createRoot(root).render(<PrototypeProvider service={service}><PrototypeApp /></PrototypeProvider>);
