import Link from "next/link";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="sf-footer">
      <div className="sf-footer-inner">
        <div className="sf-footer-brand">
          <div className="sf-brand">
            <span className="sf-brand-mark">SF</span>
            <span>Smart Finance</span>
          </div>
          <p>
            Collaborative expense tracking, receipt uploads, and real-time
            financial indicators for management teams.
          </p>
        </div>

        <div className="sf-footer-cols">
          <div>
            <h4>Workspace</h4>
            <ul>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li>
                <Link href="/dashboard/graficos">Dashboard & Charts</Link>
              </li>
              <li>
                <Link href="/dashboard/inserir">Add Transaction</Link>
              </li>
              <li>
                <Link href="/dashboard/transacoes">Transactions</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4>Account</h4>
            <ul>
              <li>
                <Link href="/login">Login</Link>
              </li>
              <li>
                <Link href="/register">Register</Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="sf-footer-bottom">
        <span>© {year} Smart Finance. All rights reserved.</span>
        <span>Next.js · PostgreSQL · Prisma</span>
      </div>
    </footer>
  );
}
