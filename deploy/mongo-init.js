db.getSiblingDB('seithithoon').createUser({ user: 'seithithoon', pwd: process.env.MONGO_APP_PASSWORD, roles: [{ role: 'readWrite', db: 'seithithoon' }] });
