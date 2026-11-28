// Run with: npm run seed   (wipes users, items and claims, then adds demo data)
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Item = require('./models/Item');
const Claim = require('./models/Claim');

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([User.deleteMany(), Item.deleteMany(), Claim.deleteMany()]);

  const admin = await User.create({ name: 'Campus Admin', email: 'admin@campus.edu', password: 'Admin@123', role: 'admin' });
  const priya = await User.create({ name: 'Priya Nair', email: 'priya@campus.edu', password: 'User@123' });
  const rahul = await User.create({ name: 'Rahul Verma', email: 'rahul@campus.edu', password: 'User@123' });
  const meera = await User.create({ name: 'Meera Iyer', email: 'meera@campus.edu', password: 'User@123' });

  const rows = [
    ['lost', 'Black Dell laptop bag', 'Bags', 'Black backpack with a Dell laptop and a blue charger inside.', 'Main Library', 1, priya],
    ['found', 'Casio scientific calculator', 'Electronics', 'Found on a desk in the second row. Has initials "RV" on the back.', 'Academic Block A', 2, rahul],
    ['lost', 'Hostel room keys', 'Keys', 'Three keys on a red ring with a small football keychain.', 'Sports Complex', 3, meera],
    ['found', 'Student ID card', 'ID & Cards', 'Sai University ID card found near the cafeteria counter.', 'Cafeteria', 3, priya],
    ['lost', 'Silver wrist watch', 'Accessories', 'Silver analog watch with a brown leather strap. Sentimental value.', 'Auditorium', 4, rahul],
    ['found', 'Blue hoodie', 'Clothing', 'Navy blue hoodie, size M, left on a bench outside the lab.', 'Computer Lab Complex', 5, meera],
    ['lost', 'Data Structures notebook', 'Books & Stationery', 'Green spiral notebook with handwritten DSA notes and a sticker on the cover.', 'Academic Block B', 6, priya],
    ['found', 'Wireless earbuds case', 'Electronics', 'White earbuds charging case, no earbuds inside.', 'Hostel Block', 7, rahul],
    ['lost', 'Umbrella', 'Other', 'Black foldable umbrella with a wooden handle.', 'Parking Area', 8, meera],
    ['found', 'Water bottle', 'Other', 'Steel bottle with a mountain sticker.', 'Sports Complex', 9, priya],
    ['lost', 'Prescription glasses', 'Accessories', 'Black rectangular frames in a grey case.', 'Main Library', 10, rahul],
    ['found', 'Pen drive 32GB', 'Electronics', 'SanDisk pen drive with a red cap found in the printer room.', 'Admin Block', 11, meera],
  ];

  const items = await Item.insertMany(
    rows.map(([type, name, category, description, location, d, user]) => ({
      type, name, category, description, location, date: daysAgo(d), reportedBy: user._id,
    }))
  );

  // A few claims so dashboards are not empty
  await Claim.create([
    { item: items[1]._id, claimant: priya._id, message: 'This is my calculator. It has a scratch on the case and my initials on the back.', contact: 'priya@campus.edu', status: 'pending' },
    { item: items[3]._id, claimant: rahul._id, message: 'I lost my ID near the cafeteria on Monday. My name is on the card.', contact: '98765 43210', status: 'pending' },
    { item: items[7]._id, claimant: meera._id, message: 'The case has a small scratch near the hinge and a blue sticker inside.', contact: 'meera@campus.edu', status: 'pending' },
  ]);

  console.log(`Seeded ${items.length} items, 4 users, 3 claims.`);
  console.log('Admin: admin@campus.edu / Admin@123');
  console.log('Users: priya@campus.edu, rahul@campus.edu, meera@campus.edu / User@123');
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
