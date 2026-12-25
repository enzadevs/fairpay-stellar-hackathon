import { AccountProvider } from "@/components/account";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <AccountProvider>{children}</AccountProvider>;
}
