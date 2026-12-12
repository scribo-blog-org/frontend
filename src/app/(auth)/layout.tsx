import { AuthContainer } from '@/layouts/AuthLayout';

export default function AuthGroupLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <AuthContainer>{children}</AuthContainer>;
}
