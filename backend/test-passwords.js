const bcrypt = require('bcryptjs');

// Test password hashing
async function testPasswords() {
  console.log('Testing password hashes...\n');
  
  // Test admin password
  const adminPassword = 'admin123';
  const adminHash = await bcrypt.hash(adminPassword, 10);
  console.log('Admin password:', adminPassword);
  console.log('Admin hash:', adminHash);
  console.log('Admin verification:', await bcrypt.compare(adminPassword, adminHash));
  console.log();
  
  // Test seller password
  const sellerPassword = 'seller123';
  const sellerHash = await bcrypt.hash(sellerPassword, 10);
  console.log('Seller password:', sellerPassword);
  console.log('Seller hash:', sellerHash);
  console.log('Seller verification:', await bcrypt.compare(sellerPassword, sellerHash));
  console.log();
  
  // Test existing hashes from database
  const existingAdminHash = '$2b$10$N9qo8uLOickgx2ZMRZoMye9YrjHkpXKtqM1hvdJzDXHFVOVYUm3yW';
  const existingSellerHash = '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';
  
  console.log('Testing existing hashes:');
  console.log('Admin hash verification:', await bcrypt.compare(adminPassword, existingAdminHash));
  console.log('Seller hash verification:', await bcrypt.compare(sellerPassword, existingSellerHash));
}

testPasswords().catch(console.error);
