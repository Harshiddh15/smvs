const bcrypt = require('bcryptjs');

async function generateSellerHash() {
  const password = 'seller123';
  const hash = await bcrypt.hash(password, 10);
  console.log('Correct hash for "seller123":', hash);
  
  // Test the hash
  const isValid = await bcrypt.compare(password, hash);
  console.log('Hash verification:', isValid);
}

generateSellerHash().catch(console.error);
