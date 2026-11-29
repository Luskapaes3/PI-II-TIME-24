
-- Autor: Gabriel André Cogo Fernandes
-- Troca as senhas em texto puro pelos hashes bcrypt
-- As senhas para digitar continuam as mesmas

UPDATE Usuario SET Senha =
'$2b$12$0GGYo7yTsQ4QK81V6ctHy.l.7TpCdL1Iac88RW1Z/nwF8FX1.L10O'
WHERE Email = 'ana.souza@pi2.com';

UPDATE Usuario SET Senha =
'$2b$12$TiVz7XARRkpDAJa5JfkwUeP9AgQDIRd7kD/zBv7Zy1x2skBmKvzzC'
WHERE Email = 'bruno.lima@pi2.com';

UPDATE Usuario SET Senha =
'$2b$12$RXns2XkxPNSlvsK45aNs/OAcX.xKCR4qlFV2Qae0H45xGBQqf6dsi'
WHERE Email = 'carla.mendes@pi2.com';

UPDATE Usuario SET Senha =
'$2b$12$i0UmGDpPuFUSJEn2ZEEg5OClwdwt/h7BftMdt7RRVRM7E6WQUYMHq'
WHERE Email = 'diego.alves@pi2.com';

UPDATE Usuario SET Senha =
'$2b$12$E94PSgdiV0RWVt8bG64BauCAix.TCCjPo9ZfbI2ZKtGFWn03Vfjai'
WHERE Email = 'elisa.rocha@pi2.com';

UPDATE Usuario SET Senha =
'$2b$12$aL3TyoLm2AWp4FRl4oYgHeqyvwHfCf31HHzX50SRa12yDkyHB06T6'
WHERE Email = 'felipe.costa@pi2.com';

COMMIT;
