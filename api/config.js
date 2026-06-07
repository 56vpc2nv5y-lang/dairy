module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const firebase = {
    apiKey: process.env.FIREBASE_API_KEY || '',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.FIREBASE_APP_ID || '',
  };
  const firebaseEnabled = Boolean(firebase.apiKey && firebase.authDomain && firebase.projectId && firebase.appId);
  res.status(200).json({
    firebase,
    firebaseEnabled,
    deepseekEnabled: Boolean(process.env.DEEPSEEK_API_KEY),
  });
};
