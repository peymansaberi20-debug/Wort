import { autoUpdate } from './utils/autoUpdate';
// باید اولین import باشد: لایهٔ ذخیره‌سازی بزرگ‌ظرفیت پشت localStorage (kvStore) پیش از هر ماژول دیگر نصب می‌شود
import './utils/kvStore';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initStorage } from './utils/storage';
import { installIconLayer } from './utils/iconLayer';
import { installPrintLayer } from './utils/printLayer';
import { installKeyboardLayer } from './utils/keyboardLayer';
import { installHScrollLayer } from './utils/hScrollLayer';
import { installTabTransition } from './utils/usePageTransition';
import { FeedbackHost } from './components/FeedbackHost';
import { ErrorBoundary } from './components/ErrorBoundary';

// لایه‌های سراسری: ایکون‌های یکدست + چاپ یکپارچه (برای همهٔ تمرین‌های فعلی و آینده)
installIconLayer();
installPrintLayer();
installKeyboardLayer();
installTabTransition(); // افکت جابه‌جایی بین تب‌ها
installHScrollLayer(); // اسکرول افقی نوار تب‌ها با چرخ و کشیدن ماوس (ویندوز)

initStorage().finally(() => {
  createRoot(document.getElementById('root')!).render(<ErrorBoundary label="برنامه"><App /><FeedbackHost /></ErrorBoundary>);
});

autoUpdate();
