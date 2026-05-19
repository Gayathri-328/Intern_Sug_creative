const mongoose = require('mongoose');
const User = require('./backend/models/User');

mongoose.connect('mongodb://127.0.0.1:27017/exam_registration').then(async () => {
  const users = await User.find({ isVerified: true });
  for (const user of users) {
    if (!user.block || !user.floor) {
      console.log(`Fixing user ${user.registrationNumber}`);
      user.block = 'Block A';
      user.floor = 1;
      await user.save();
    } else {
        console.log(`User ${user.registrationNumber} is fine: ${user.block}, Floor ${user.floor}`);
    }
  }
  console.log('Done!');
  process.exit(0);
});
