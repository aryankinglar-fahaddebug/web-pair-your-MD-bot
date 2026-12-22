const settings = require("./settings");

// Global branding variables (Knightbot plugins compatibility ke liye)
global.owner = settings.ownerNumber ? [settings.ownerNumber] : [];
global.premium = settings.ownerNumber ? [settings.ownerNumber] : [];
global.botname = settings.botName;
global.packname = settings.botName;
global.author = settings.ownerName;
global.wm = settings.botName;
global.footer = settings.footer;
global.channelLink = settings.channelLink;

module.exports = {
  botName: settings.botName,
  ownerName: settings.ownerName,
  ownerNumber: settings.ownerNumber,
  prefix: settings.prefix,
  customPairingCode: settings.customPairingCode,
  footer: settings.footer,

  // Official WhatsApp Channel
  channelLink: settings.channelLink,
  channelInviteCode: settings.channelInviteCode,
  channelName: settings.channelName,

  // Default Bot Settings
  WARN_COUNT: 3,
  botLogo: settings.botLogo,
  antidelete: true,
  antilink: false,
  welcome: true
};
