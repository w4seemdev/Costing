import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

const root = document.getElementById('root');
if (root === null) throw new Error('The production costing workspace could not open.');

createRoot(root).render(<App />);
