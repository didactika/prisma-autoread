# prisma-autoread

[![npm version](https://img.shields.io/npm/v/@didactika/prisma-autoread.svg?logo=npm)](https://www.npmjs.com/package/@didactika/prisma-autoread)
[![CI](https://img.shields.io/github/actions/workflow/status/didactika/prisma-autoread/ci.yml?branch=main&logo=github&label=CI)](https://github.com/didactika/prisma-autoread/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Read and search endpoints over Prisma models for Express, NestJS, Fastify and Hono. One declaration gives a model routes that list, count, aggregate and group its records, with filtering, sorting, field selection, relation includes and pagination. The generated routes only read.

A query arrives as a URL (bracket syntax, RSQL or a subset of OData `$filter`) or as a JSON body with `QUERY` or `POST`. A list is answered as HAL, plain JSON, JSON:API or CSV.

## Installation

```bash
npm install @didactika/prisma-autoread @prisma/client
npm install express   # only for Express applications
npx prisma generate
```

## Quick start

```ts
import express, { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { createAutoRead } from '@didactika/prisma-autoread';

const prisma = new PrismaClient();
const app = express();
const users = Router();

createAutoRead({ model: 'User', delegate: prisma.user, legacy: false }).applyTo(users);
app.use('/users', users);
app.listen(3000);
```

```text
GET /users?filter[age][gte]=30&sort=-createdAt&fields=id,firstName&page=2
```

`legacy: false` enables the syntax above. The default, `legacy: true`, keeps the query syntax of the 0.x releases.

Every field and relation of the model can be queried, and every column is returned, unless you set the `security` option. The library does not authenticate or authorize users: put that in front of the endpoint. See [Security](https://docs.didactika.org/en/packages/prisma-autoread/concepts/security/).

## Documentation

The full documentation is in English and [Spanish](https://docs.didactika.org/es/packages/prisma-autoread/).

- [Overview](https://docs.didactika.org/en/packages/prisma-autoread/)
- [Installation](https://docs.didactika.org/en/packages/prisma-autoread/getting-started/installation/) and [First use](https://docs.didactika.org/en/packages/prisma-autoread/getting-started/first-use/)
- [How it works](https://docs.didactika.org/en/packages/prisma-autoread/concepts/how-it-works/)
- [Protect an endpoint](https://docs.didactika.org/en/packages/prisma-autoread/guides/protect-an-endpoint/)
- [Query language](https://docs.didactika.org/en/packages/prisma-autoread/reference/query-language/) and [Configuration](https://docs.didactika.org/en/packages/prisma-autoread/reference/configuration/)
- [Errors](https://docs.didactika.org/en/packages/prisma-autoread/reference/errors/) and [Troubleshooting](https://docs.didactika.org/en/packages/prisma-autoread/guides/troubleshooting/)
- [Compatibility and migration from 0.x](https://docs.didactika.org/en/packages/prisma-autoread/reference/compatibility/)

Runnable examples are in [`examples/`](./examples/README.md).

## Contributors

[![Contributors](https://contrib.rocks/image?repo=didactika/prisma-autoread)](https://github.com/didactika/prisma-autoread/graphs/contributors)

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](LICENSE) (c) [Didactika](https://github.com/didactika)
