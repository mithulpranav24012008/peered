import { expect, it } from "vitest";
import { databaseTls } from "@/lib/db-tls";

it("checks Supabase's certificate, encrypts other remote hosts, and skips this computer", () => {
  expect(databaseTls("postgresql://u:p@aws-0-ap-south-1.pooler.supabase.com:6543/postgres")).toMatchObject({ rejectUnauthorized: true, minVersion: "TLSv1.2" });
  expect(databaseTls("postgres://u:p@db.example.org/x")).toBe("require");
  expect(databaseTls("postgres://u:p@evil-supabase.com.example.org/x")).toBe("require");
  expect(databaseTls("postgres://localhost:5432/x")).toBe(false);
});
