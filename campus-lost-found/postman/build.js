// Generates LostFound.postman_collection.json  (run: node postman/build.js)
const fs = require('fs');
const H = [{ key: 'Content-Type', value: 'application/json' }];
const auth = (v) => [{ key: 'Content-Type', value: 'application/json' }, { key: 'Authorization', value: `Bearer {{${v}}}` }];

const req = (name, method, path, { headers = H, body, pre, tests }) => ({
  name,
  event: [
    ...(pre ? [{ listen: 'prerequest', script: { type: 'text/javascript', exec: pre } }] : []),
    { listen: 'test', script: { type: 'text/javascript', exec: tests } },
  ],
  request: {
    method,
    header: headers,
    ...(body ? { body: { mode: 'raw', raw: JSON.stringify(body, null, 2) } } : {}),
    url: { raw: `{{baseUrl}}${path}`, host: ['{{baseUrl}}'], path: path.replace(/^\//, '').split('?')[0].split('/'), ...(path.includes('?') ? { query: path.split('?')[1].split('&').map((p) => ({ key: p.split('=')[0], value: p.split('=')[1] })) } : {}) },
  },
});

const item = { type: 'lost', name: 'Postman test umbrella', category: 'Other', description: 'Black umbrella created by Postman', location: 'Main Library', date: '2026-11-20' };

const items = [
  req('01 Register - success (201)', 'POST', '/api/auth/register', {
    body: { name: 'Postman User', email: '{{newEmail}}', password: 'Secret@123' },
    pre: ["pm.collectionVariables.set('newEmail', 'pm' + Date.now() + '@campus.edu');"],
    tests: ["pm.test('Status is 201', () => pm.response.to.have.status(201));", "pm.test('Returns token and user', () => { const j = pm.response.json(); pm.expect(j.token).to.be.a('string'); pm.expect(j.user.role).to.eql('user'); });"],
  }),
  req('02 Register - invalid input (400)', 'POST', '/api/auth/register', {
    body: { name: 'A', email: 'not-an-email', password: '123' },
    tests: ["pm.test('Status is 400', () => pm.response.to.have.status(400));", "pm.test('Has error message', () => pm.expect(pm.response.json().message).to.be.a('string'));"],
  }),
  req('03 Login - success (200)', 'POST', '/api/auth/login', {
    body: { email: 'priya@campus.edu', password: 'User@123' },
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.collectionVariables.set('token', pm.response.json().token);"],
  }),
  req('04 Login - wrong password (401)', 'POST', '/api/auth/login', {
    body: { email: 'priya@campus.edu', password: 'wrong-password' },
    tests: ["pm.test('Status is 401', () => pm.response.to.have.status(401));"],
  }),
  req('05 Get all items (200)', 'GET', '/api/items', {
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.test('Returns an items array', () => pm.expect(pm.response.json().items).to.be.an('array'));"],
  }),
  req('06 Search and filter items (200)', 'GET', '/api/items?q=bag&category=Bags&sort=oldest', {
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.test('All results are in the Bags category', () => pm.response.json().items.forEach(i => pm.expect(i.category).to.eql('Bags')));"],
  }),
  req('07 Create item - success (201)', 'POST', '/api/items', {
    headers: auth('token'), body: item,
    tests: ["pm.test('Status is 201', () => pm.response.to.have.status(201));", "pm.collectionVariables.set('itemId', pm.response.json().item._id);"],
  }),
  req('08 Create item - invalid input (400)', 'POST', '/api/items', {
    headers: auth('token'), body: { ...item, name: '', category: 'Spaceships' },
    tests: ["pm.test('Status is 400', () => pm.response.to.have.status(400));"],
  }),
  req('09 Create item - no token (401 unauthorized)', 'POST', '/api/items', {
    body: item,
    tests: ["pm.test('Status is 401', () => pm.response.to.have.status(401));"],
  }),
  req('10 Get item by id (200)', 'GET', '/api/items/{{itemId}}', {
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.test('Correct item returned', () => pm.expect(pm.response.json().item.name).to.eql('Postman test umbrella'));"],
  }),
  req('11 Get item - unknown id (404)', 'GET', '/api/items/64b000000000000000000000', {
    tests: ["pm.test('Status is 404', () => pm.response.to.have.status(404));"],
  }),
  req('12 Update item (200)', 'PUT', '/api/items/{{itemId}}', {
    headers: auth('token'), body: { description: 'Updated description from Postman' },
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.test('Description updated', () => pm.expect(pm.response.json().item.description).to.include('Updated'));"],
  }),
  req('13 Duplicate-item alert (custom feature)', 'GET', '/api/items/duplicates?name=umbrella&category=Other', {
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.test('Finds a possible match', () => pm.expect(pm.response.json().matches.length).to.be.above(0));"],
  }),
  req('14 Login as second user (200)', 'POST', '/api/auth/login', {
    body: { email: 'rahul@campus.edu', password: 'User@123' },
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.collectionVariables.set('token2', pm.response.json().token);"],
  }),
  req('15 Submit claim (201)', 'POST', '/api/claims', {
    headers: auth('token2'), body: { itemId: '{{itemId}}', message: 'This is my umbrella, it has a wooden handle', contact: '9876543210' },
    tests: ["pm.test('Status is 201', () => pm.response.to.have.status(201));", "pm.collectionVariables.set('claimId', pm.response.json().claim._id);"],
  }),
  req('16 Submit duplicate claim (409)', 'POST', '/api/claims', {
    headers: auth('token2'), body: { itemId: '{{itemId}}', message: 'Trying to claim twice' },
    tests: ["pm.test('Status is 409', () => pm.response.to.have.status(409));"],
  }),
  req('17 Claim own item (400)', 'POST', '/api/claims', {
    headers: auth('token'), body: { itemId: '{{itemId}}', message: 'Claiming my own item' },
    tests: ["pm.test('Status is 400', () => pm.response.to.have.status(400));"],
  }),
  req('18 Approve claim as non-owner (403)', 'PUT', '/api/claims/{{claimId}}/status', {
    headers: auth('token2'), body: { status: 'approved' },
    tests: ["pm.test('Status is 403', () => pm.response.to.have.status(403));"],
  }),
  req('19 Approve claim as owner (200)', 'PUT', '/api/claims/{{claimId}}/status', {
    headers: auth('token'), body: { status: 'approved' },
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.test('Claim approved', () => pm.expect(pm.response.json().claim.status).to.eql('approved'));"],
  }),
  req('20 Admin stats as normal user (403)', 'GET', '/api/admin/stats', {
    headers: auth('token'),
    tests: ["pm.test('Status is 403', () => pm.response.to.have.status(403));"],
  }),
  req('21 Login as admin (200)', 'POST', '/api/auth/login', {
    body: { email: 'admin@campus.edu', password: 'Admin@123' },
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.collectionVariables.set('adminToken', pm.response.json().token);"],
  }),
  req('22 Admin stats (200)', 'GET', '/api/admin/stats', {
    headers: auth('adminToken'),
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));", "pm.test('Has totals', () => { const j = pm.response.json(); pm.expect(j.items).to.be.a('number'); pm.expect(j.users).to.be.a('number'); });"],
  }),
  req('23 Delete item as another user (403)', 'DELETE', '/api/items/{{itemId}}', {
    headers: auth('token2'),
    tests: ["pm.test('Status is 403', () => pm.response.to.have.status(403));"],
  }),
  req('24 Delete item as owner (200)', 'DELETE', '/api/items/{{itemId}}', {
    headers: auth('token'),
    tests: ["pm.test('Status is 200', () => pm.response.to.have.status(200));"],
  }),
];

const collection = {
  info: { name: 'Campus Lost and Found API', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  variable: [{ key: 'baseUrl', value: 'http://localhost:5000' }],
  item: items,
};
fs.writeFileSync(__dirname + '/LostFound.postman_collection.json', JSON.stringify(collection, null, 2));
console.log(`Wrote ${items.length} requests`);
