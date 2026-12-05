import './storefront/legacy.js';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { loadCatalog } from './storefront/catalog.js';
import Storefront from './storefront/Storefront.jsx';
/* The live stylesheets, unchanged and in the live page's order, so the design is identical. */
import '../../site-live/style.css';
import '../../site-live/quantity.css';
import '../../site-live/palette.css';
import './storefront/react-fixes.css';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
const data = await loadCatalog();
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={base}>
      <Storefront data={data} />
    </BrowserRouter>
  </React.StrictMode>
);
