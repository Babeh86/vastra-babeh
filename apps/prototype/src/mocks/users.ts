/**
 * Akun yang bisa login saat mode mock — diturunkan dari master User + Role
 * (`mocks/master/users.mock.ts`), jadi satu sumber dengan layar Master Data.
 * Kartu di layar login: core/demo-accounts.ts (UI tidak boleh mengimpor mocks/).
 */
import type { DemoUser } from "@ozwals/mock-server";
import { toDemoUsers } from "./master/users.mock";

export const demoUsers: DemoUser[] = toDemoUsers();
