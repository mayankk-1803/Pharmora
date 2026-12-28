import { validate } from "../src/config/validate";
import { random } from "../src/common/utilities/tokens";
process.loadEnvFile();
process.env.NODE_ENV = "test";
process.env.MAIL_PROVIDER = "local";
process.env.JWT_ACCESS_SECRET = random();
if (validate(process.env).DB_NAME !== "pharmora_test")
  throw Error("Unsafe database");
