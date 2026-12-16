import {createRoot} from 'react-dom/client';
import App from './app/page.jsx';
import {Updates,Installation} from './app/mobile.jsx';
import './app/globals.css';
const View=/^\/instalar\/?$/.test(location.pathname)&&!navigator.standalone&&!matchMedia("(display-mode: standalone)").matches?Installation:App;
const launch=()=>createRoot(document.getElementById('root')).render(<><Updates/><View/></>);
if(matchMedia('(display-mode: standalone)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches)setTimeout(launch,420);
else launch();
