import {createRoot} from 'react-dom/client';
import App from './app/page.jsx';
import {Updates} from './app/mobile.jsx';
import './app/globals.css';
const launch=()=>createRoot(document.getElementById('root')).render(<><Updates/><App/></>);
if(matchMedia('(display-mode: standalone)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches)setTimeout(launch,420);
else launch();
