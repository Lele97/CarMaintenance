'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  const mode = document.body.dataset.storageMode || 'mongodb';
  const select = document.getElementById('header-vehicle-select');
  const quickForm = document.getElementById('quick-entry-form');

  async function loadVehicles() {
    if (mode === 'browser' && window.CarStorage) {
      await CarStorage.init();
      return CarStorage.listCollection('vehicles');
    }
    try {
      const res = await fetch('/api/vehicles');
      if (!res.ok) return [];
      return res.json();
    } catch {
      return [];
    }
  }

  const vehicles = await loadVehicles();
  if (select) {
    const selected = localStorage.getItem('carmaintenance_selected_vehicle') || '';
    select.innerHTML = vehicles.map((vehicle) => {
      const id = vehicle.id || vehicle._id;
      return `<option value="${id}" ${String(id) === selected ? 'selected' : ''}>${vehicle.name}</option>`;
    }).join('') || '<option value="">Veicolo principale</option>';
    select.addEventListener('change', () => {
      localStorage.setItem('carmaintenance_selected_vehicle', select.value);
      const url = new URL(window.location.href);
      if (url.pathname === '/') {
        url.searchParams.set('vehicleId', select.value);
        window.location.href = url.toString();
      }
    });
  }

  if (quickForm) {
    quickForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const km = Number(document.getElementById('quick-km').value);
      if (!Number.isFinite(km) || km < 0) return;
      const vehicle = vehicles.find((item) => String(item.id || item._id) === (select && select.value)) || vehicles[0];
      const payload = {
        date: new Date().toISOString().slice(0, 10),
        categoria: 'Altro',
        intervento: 'Lettura chilometrica rapida',
        kilometri: km,
        costo: 0,
        veicolo: vehicle ? vehicle.name : 'Veicolo Principale',
        vehicleId: vehicle ? (vehicle.id || vehicle._id) : ''
      };
      if (mode === 'browser') {
        await CarStorage.add(payload);
      } else {
        await fetch('/add/insert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        });
      }
      window.location.reload();
    });
  }

  if (mode !== 'browser' || !window.CarStorage) return;

  const path = window.location.pathname;
  if (path === '/vehicles') {
    const list = document.querySelector('.row.g-3.mb-4');
    if (list) {
      const localVehicles = await CarStorage.listCollection('vehicles');
      list.innerHTML = localVehicles.map((vehicle) => `
        <div class="col-12 col-md-6 col-lg-4">
          <div class="card modern-card p-3 h-100">
            <h2 class="h5 fw-bold">${vehicle.name}</h2>
            <p class="small text-muted mb-0">${[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(' · ') || 'Dati locali'}</p>
          </div>
        </div>
      `).join('');
    }
    const form = document.querySelector('form[action="/vehicles"]');
    if (form) {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        await CarStorage.saveCollectionItem('vehicles', data);
        window.location.reload();
      });
    }
  }
});
