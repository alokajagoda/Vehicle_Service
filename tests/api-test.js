// Quick automated check of every endpoint + a concurrency race. Run: node tests/api-test.js
const B = 'http://127.0.0.1:' + (process.env.PORT || 3000);
let pass = 0, fail = 0;
async function call(method, path, body) {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json() };
}
function expect(name, got, want) {
  const ok = got === want; ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (got ${got}, want ${want})`);
}
(async () => {
  let r;
  r = await call('GET', '/api/vehicles'); expect('GET vehicles', r.status, 200);
  r = await call('POST', '/api/vehicles', { plate: 'TEST-777', make: 'Toyota', model: 'Prius', year: 2017, owner_name: 'Test Owner', owner_email: 'test@mail.com' });
  expect('POST vehicle', r.status, 201); const vid = r.data.vehicle.vehicle_id;
  r = await call('POST', '/api/vehicles', { plate: 'TEST-777', make: 'X', model: 'Y', year: 2017, owner_name: 'Dup' }); expect('POST duplicate reg -> 409', r.status, 409);
  r = await call('POST', '/api/vehicles', { plate: 'AB-1', make: 'X', owner_email: 'bad' }); expect('POST invalid vehicle -> 422', r.status, 422);
  r = await call('PUT', `/api/vehicles/${vid}`, { owner_phone: '0701112233' }); expect('PUT vehicle', r.status, 200);
  r = await call('GET', '/api/vehicles/999'); expect('GET vehicle 999 -> 404', r.status, 404);
  r = await call('GET', '/api/vehicles/1/history'); expect('GET history', r.status, 200);
  r = await call('POST', '/api/bays', { name: 'Test Bay', type: 'General', hourly_rate: 2500, branch: 'Colombo' }); expect('POST bay', r.status, 201); const bid = r.data.bay.bay_id;
  r = await call('PUT', `/api/bays/${bid}`, { hourly_rate: 2600 }); expect('PUT bay', r.status, 200);
  r = await call('DELETE', `/api/bays/${bid}`); expect('DELETE bay', r.status, 200);
  r = await call('GET', '/api/bays'); expect('GET bays', r.status, 200);

  const win = { start_time: '2027-03-01 09:00', end_time: '2027-03-01 11:00' };
  r = await call('POST', '/api/bookings', { vehicle_id: vid, bay_id: 3, service_type: 'Oil Change', ...win });
  expect('POST booking', r.status, 201); expect('cost = 2h x 2800', r.data.booking.cost, '5600.00'); const bk = r.data.booking.id;
  r = await call('POST', '/api/bookings', { vehicle_id: 2, bay_id: 3, service_type: 'Oil Change', ...win }); expect('same bay same time -> 409', r.status, 409);
  r = await call('POST', '/api/bookings', { vehicle_id: 2, bay_id: 3, service_type: 'Oil Change', start_time: '2027-03-01 10:00', end_time: '2027-03-01 12:00' }); expect('overlapping bay -> 409', r.status, 409);
  r = await call('POST', '/api/bookings', { vehicle_id: vid, bay_id: 4, service_type: 'Oil Change', ...win }); expect('same vehicle two bays -> 409', r.status, 409);
  r = await call('POST', '/api/bookings', { vehicle_id: 2, bay_id: 3, service_type: 'Oil Change', start_time: '2027-03-01 11:00', end_time: '2027-03-01 12:00' }); expect('back-to-back allowed', r.status, 201);
  r = await call('POST', '/api/bookings', { vehicle_id: 2, bay_id: 3, service_type: 'Flying', start_time: '2020-01-01 09:00', end_time: '2020-01-01 08:00' }); expect('invalid booking -> 422', r.status, 422);
  r = await call('POST', '/api/bookings', { vehicle_id: 999, bay_id: 3, service_type: 'Oil Change', start_time: '2027-04-01 09:00', end_time: '2027-04-01 10:00' }); expect('unknown vehicle -> 404', r.status, 404);
  r = await call('PUT', `/api/bookings/${bk}`, { start_time: '2027-03-02 09:00', end_time: '2027-03-02 12:00' }); expect('PUT reschedule', r.status, 200); expect('new cost 3h', r.data.booking.cost, '8400.00');
  r = await call('PUT', `/api/bookings/${bk}`, { start_time: '2027-03-01 11:30', end_time: '2027-03-01 12:30' }); expect('reschedule into clash -> 409', r.status, 409);
  r = await call('GET', `/api/bookings?vehicle_id=${vid}`); expect('GET bookings filter', r.status, 200);
  r = await call('GET', `/api/bookings/${bk}`); expect('GET booking', r.status, 200);
  r = await call('PATCH', `/api/bookings/${bk}/status`, { status: 'COMPLETED' }); expect('SCHEDULED->COMPLETED -> 409', r.status, 409);
  r = await call('PATCH', `/api/bookings/${bk}/status`, { status: 'CANCELLED' }); expect('PATCH cancel', r.status, 200);
  r = await call('POST', '/api/bookings', { vehicle_id: 2, bay_id: 3, service_type: 'Oil Change', start_time: '2027-03-02 09:00', end_time: '2027-03-02 10:00' }); expect('slot free after cancel', r.status, 201);
  r = await call('DELETE', `/api/vehicles/1`); expect('DELETE vehicle with bookings -> 409', r.status, 409);

  // Concurrency: 10 users try to book the same bay & time at once -> exactly one wins
  const race = { bay_id: 5, service_type: 'Full Service', start_time: '2027-05-05 09:00', end_time: '2027-05-05 11:00' };
  const results = await Promise.all([1, 2, 3, 4].flatMap(v => [v]).concat([1, 2, 3, 4, vid, 1]).map(v => call('POST', '/api/bookings', { vehicle_id: v, ...race })));
  const ok = results.filter(x => x.status === 201).length, conflict = results.filter(x => x.status === 409).length;
  expect('race: exactly 1 booking created', ok, 1); expect('race: 9 rejected with 409', conflict, 9);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
