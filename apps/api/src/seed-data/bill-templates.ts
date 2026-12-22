/** Egyptian bill templates (PROJECT_PLAN §10.6). The user switches on the ones they pay. */
export type BillTemplateSeed = {
  id: string;
  name: string;
  icon: string;
  categoryId: string;
  frequency: 'monthly' | 'bimonthly' | 'quarterly' | 'yearly';
  isPrepaid: boolean;
  providers: string[];
};

export const BILL_TEMPLATES: BillTemplateSeed[] = [
  { id: 'rent', name: 'Rent', icon: 'home', categoryId: 'housing', frequency: 'monthly', isPrepaid: false, providers: [] },
  { id: 'electricity', name: 'Electricity (monthly bill)', icon: 'flash', categoryId: 'utilities', frequency: 'monthly', isPrepaid: false, providers: [] },
  { id: 'electricity_prepaid', name: 'Electricity (prepaid meter)', icon: 'flash', categoryId: 'utilities', frequency: 'monthly', isPrepaid: true, providers: [] },
  { id: 'water', name: 'Water', icon: 'water', categoryId: 'utilities', frequency: 'monthly', isPrepaid: false, providers: [] },
  { id: 'natural_gas', name: 'Natural gas', icon: 'flame', categoryId: 'utilities', frequency: 'monthly', isPrepaid: false, providers: [] },
  { id: 'home_internet', name: 'Home internet', icon: 'wifi', categoryId: 'telecom', frequency: 'monthly', isPrepaid: false, providers: ['WE', 'Vodafone', 'Orange', 'e&'] },
  { id: 'mobile_line', name: 'Mobile line', icon: 'phone-portrait', categoryId: 'telecom', frequency: 'monthly', isPrepaid: false, providers: ['Vodafone', 'Orange', 'e&', 'WE'] },
  { id: 'building_fees', name: 'Building fees', icon: 'business', categoryId: 'housing', frequency: 'monthly', isPrepaid: false, providers: [] },
  { id: 'school_fees', name: 'School / university fees', icon: 'library', categoryId: 'school_fees', frequency: 'yearly', isPrepaid: false, providers: [] },
  { id: 'club_membership', name: 'Club membership', icon: 'tennisball', categoryId: 'subscriptions', frequency: 'yearly', isPrepaid: false, providers: [] },
  { id: 'streaming', name: 'Streaming (TV & films)', icon: 'tv', categoryId: 'subscriptions', frequency: 'monthly', isPrepaid: false, providers: ['Netflix', 'Shahid', 'Watch It', 'OSN+', 'Disney+'] },
  { id: 'music', name: 'Music', icon: 'musical-notes', categoryId: 'subscriptions', frequency: 'monthly', isPrepaid: false, providers: ['Anghami', 'Spotify', 'YouTube Premium'] },
  { id: 'gym', name: 'Gym', icon: 'barbell', categoryId: 'subscriptions', frequency: 'monthly', isPrepaid: false, providers: [] },
  { id: 'transport_card', name: 'Transport (metro card, fuel)', icon: 'train', categoryId: 'transport', frequency: 'monthly', isPrepaid: true, providers: [] },
  { id: 'domestic_help', name: 'Domestic help', icon: 'hand-left', categoryId: 'household_help', frequency: 'monthly', isPrepaid: false, providers: [] },
  { id: 'insurance', name: 'Insurance', icon: 'shield', categoryId: 'insurance', frequency: 'yearly', isPrepaid: false, providers: [] },
];
