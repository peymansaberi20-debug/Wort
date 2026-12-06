import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initStorage } from './src/storage';

initStorage().finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
