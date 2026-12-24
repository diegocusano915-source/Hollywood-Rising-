/** Roadmap 3 #8: merged into the one Endorsements hub. Redirect wrapper. */
import React from 'react';
import { EndorsementsView } from '../world/EndorsementsView';
export const BrandPartnershipsView: React.FC<{ representationState?: any; onRefresh?: () => void; onBack: () => void }> =
  ({ onBack }) => <EndorsementsView onBack={onBack} backLabel="Back to Representation" />;
