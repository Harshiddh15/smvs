const bcrypt = require('bcryptjs');

async function generateCorrectHash() {
  const password = 'admin123';
  const hash = await bcrypt.hash(password, 10);
  console.log('Correct hash for "admin123":', hash);
  
  // Test the hash
  const isValid = await bcrypt.compare(password, hash);
  console.log('Hash verification:', isValid);
}

generateCorrectHash().catch(console.error);
