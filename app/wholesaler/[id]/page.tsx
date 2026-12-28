import WholesalerProfileClient from './wholesaler-profile-client';

export function generateStaticParams() {
  return [{ id: 'placeholder' }];
}

export default function WholesalerProfilePage() {
  return <WholesalerProfileClient />;
}
