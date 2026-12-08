import {generateKeyPairSync} from 'node:crypto';
const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const pub=pair.publicKey.export({format:'jwk'});const priv=pair.privateKey.export({format:'jwk'});
const decode=s=>Buffer.from(s,'base64url');
console.log('\nGuardá ESTAS claves solo en las variables de entorno de Hostinger. No las subas al repositorio.');
console.log('VAPID_PUBLIC_KEY='+Buffer.concat([Buffer.from([4]),decode(pub.x),decode(pub.y)]).toString('base64url'));
console.log('VAPID_PRIVATE_KEY='+priv.d);
console.log('VAPID_SUBJECT=mailto:TU-CORREO@EJEMPLO.COM');
