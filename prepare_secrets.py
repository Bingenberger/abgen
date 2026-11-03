import os,secrets
from pathlib import Path
os.umask(0o077)
directory=Path('.private');directory.mkdir(mode=0o700)
password=secrets.token_hex(32)
for name,value in {'db-admin':secrets.token_hex(32),'db-app':password,
 'database-url':'postgresql://abgen:'+password+'@postgres:5432/abgen'}.items():
 fd=os.open(directory/name,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o444)
 with os.fdopen(fd,'w') as stream:stream.write(value);stream.flush();os.fchmod(stream.fileno(),0o444)
print('Private database credentials created; set ABGEN_SECRETS_DIR to absolute .private directory.')
