'use strict';

const { expect } = require('chai');
const request = require('supertest');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/database');
const User = require('../models/User');
const Intervention = require('../models/Intervention');
const Vehicle = require('../models/Vehicle');

describe('authentication and owner isolation', function () {
  this.timeout(15000);
  const previous = process.env.AUTH_REQUIRED;

  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.AUTH_REQUIRED = 'true';
    await connectDB();
  });

  after(async () => {
    process.env.AUTH_REQUIRED = previous;
    await disconnectDB();
  });

  it('rejects anonymous access to the dashboard API', async function () {
    const res = await request(app).get('/api/interventions').set('Accept', 'application/json');
    expect(res.status).to.equal(401);
  });

  it('isolates interventions between two authenticated users', async function () {
    const userA = request.agent(app);
    const userB = request.agent(app);
    const stamp = Date.now();

    await userA.post('/auth/register').type('form').send({
      name: 'Utente A',
      email: `a-${stamp}@example.test`,
      password: 'Password123!'
    });
    await userB.post('/auth/register').type('form').send({
      name: 'Utente B',
      email: `b-${stamp}@example.test`,
      password: 'Password123!'
    });

    const created = await userA
      .post('/add/insert')
      .set('Accept', 'application/json')
      .send({
        date: '2026-02-01',
        categoria: 'Tagliando',
        intervento: 'Intervento privato A',
        kilometri: 1000,
        costo: 10
      });
    expect(created.status).to.equal(201);

    const listB = await userB.get('/data').set('Accept', 'application/json');
    expect(listB.status).to.equal(200);
    const leaked = (listB.body || []).some((item) => item.intervento === 'Intervento privato A');
    expect(leaked).to.equal(false);

    const id = created.body.item && (created.body.item._id || created.body.item.id);
    const cross = await userB.get(`/api/interventions/${id}`).set('Accept', 'application/json');
    expect(cross.status).to.equal(404);

    await Intervention.deleteMany({ intervento: 'Intervento privato A' });
    await Vehicle.deleteMany({ ownerId: { $ne: null } });
    await User.deleteMany({ email: new RegExp(`${stamp}@example\\.test`) });
  });
});
