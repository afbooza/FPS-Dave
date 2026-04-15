require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  azureClientId: process.env.AZURE_CLIENT_ID || '',
  azureClientSecret: process.env.AZURE_CLIENT_SECRET || '',
  azureTenantId: process.env.AZURE_TENANT_ID || '',
  onedriveUserEmail: process.env.ONEDRIVE_USER_EMAIL || '',
  notificationEmail: process.env.NOTIFICATION_EMAIL || '',
};
