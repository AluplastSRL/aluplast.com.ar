import { createDbClient } from '../src/index.ts';
import { parseLocalConnection } from '../src/local-database.ts';
import { seedDatabase } from '../src/seed.ts';
import { readConnection } from './connection.ts';

const connectionString = readConnection();
parseLocalConnection({ connectionString });

const client = createDbClient({ connectionString });
try {
    const { created } = await seedDatabase({ db: client.db });
    process.stdout.write(
        created ? 'Fictional data loaded\n' : 'Nothing to do: the catalog already has products\n'
    );
} finally {
    await client.close();
}
