require('dotenv').config();
const { loadEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const Issue = require('./models/Issue');
const { URGENCY_RANK } = require('./models/Issue');
const User = require('./models/User');
const { SEED_USERS, SEED_ISSUES } = require('./data/seedData');

const buildStatusHistory = (status, citizenId, adminId) => {
  const now = Date.now();
  const history = [
    {
      from: null,
      to: 'OPEN',
      updatedBy: citizenId,
      note: 'Issue reported',
      timestamp: new Date(now - 1000 * 60 * 120)
    }
  ];

  if (status === 'IN_PROGRESS') {
    history.push({
      from: 'OPEN',
      to: 'IN_PROGRESS',
      updatedBy: adminId,
      note: 'Crew dispatched for inspection',
      timestamp: new Date(now - 1000 * 60 * 60)
    });
  } else if (status === 'RESOLVED') {
    history.push(
      {
        from: 'OPEN',
        to: 'IN_PROGRESS',
        updatedBy: adminId,
        note: 'Crew dispatched for repair',
        timestamp: new Date(now - 1000 * 60 * 90)
      },
      {
        from: 'IN_PROGRESS',
        to: 'RESOLVED',
        updatedBy: adminId,
        note: 'Repair completed and verified',
        timestamp: new Date(now - 1000 * 60 * 15)
      }
    );
  } else if (status === 'REJECTED') {
    history.push({
      from: 'OPEN',
      to: 'REJECTED',
      updatedBy: adminId,
      note: 'Closed as duplicate report',
      timestamp: new Date(now - 1000 * 60 * 30)
    });
  }

  return history;
};

const seedDB = async () => {
  const env = loadEnv();
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run destructive seed script in production.');
  }

  await connectDB(env.MONGO_URI);

  console.log('Clearing existing issues and users...');
  await Promise.all([Issue.deleteMany({}), User.deleteMany({})]);

  const userMap = {};
  for (const spec of SEED_USERS) {
    const user = new User({
      name: spec.name,
      email: spec.email,
      role: spec.role,
      department: spec.department
    });
    const password = process.env[spec.passwordEnv] || spec.defaultPassword;
    await user.setPassword(password);
    await user.save();
    userMap[spec.key] = user;
  }

  const citizenUser = userMap.citizen;
  const adminUser = userMap.admin;

  const docs = SEED_ISSUES.map((item) => {
    const reporter = userMap[item.reporterKey] || citizenUser;
    return {
      title: item.title,
      description: item.description,
      category: item.category,
      urgency: item.urgency,
      urgencyRank: URGENCY_RANK[item.urgency] || 2,
      address: item.address,
      location: item.location,
      status: item.status,
      statusHistory: buildStatusHistory(item.status, reporter._id, adminUser._id),
      aiSummary: item.aiSummary,
      triageSource: 'fallback',
      triageStatus: 'COMPLETED',
      upvotes: 1,
      upvotedBy: [reporter._id],
      isEscalated: false,
      escalatedAt: null,
      escalationReason: '',
      reporter: reporter._id,
      reporterName: reporter.name,
      reporterEmail: reporter.email,
      imageUrl: item.imageUrl || ''
    };
  });

  const created = await Issue.insertMany(docs);
  await Issue.syncIndexes();
  console.log(`Seeded ${created.length} GeoJSON issues and ${SEED_USERS.length} accounts.`);
};

seedDB()
  .then(async () => {
    await disconnectDB();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error(`Seeding failed: ${err.message}`);
    await disconnectDB();
    process.exit(1);
  });
