import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initStorage } from './utils/storage';
import { installIconLayer } from './utils/iconLayer';
import { installPrintLayer } from './utils/printLayer';

// لایه‌های سراسری: ایکون‌های یکدست + چاپ یکپارچه (برای همهٔ تمرین‌های فعلی و آینده)
installIconLayer();
installPrintLayer();

initStorage().finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
