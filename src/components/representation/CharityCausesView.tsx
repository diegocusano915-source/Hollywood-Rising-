/** Consolidated (Roadmap 4 #3): Charity & Public Causes now lives inside
 * the Global Foundation hub. This wrapper migrates legacy giving once and
 * redirects straight into the Foundation — one hub, no duplicates. */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RepresentationFullState } from '../../types/representation';
import { EmpireService } from '../../services/empireService';
import { migrateLegacyCharities } from '../../services/foundationEngine';
import { FoundationView } from '../empire/FoundationView';
import { EmpireFullState } from '../../types/empire';

export const CharityCausesView: React.FC<{representationState:RepresentationFullState;onRefresh:()=>void;onBack:()=>void}> =
({representationState,onBack})=>{
  const {player}=useGame();
  const [empire,setEmpire]=useState<EmpireFullState>(()=>{
    const es=EmpireService.getState(player);
    const r=migrateLegacyCharities(es.foundation, representationState.charities||[]);
    if(r.total>0||!es.foundation.legacyCharityMigrated) EmpireService.saveState(es);
    return es;
  });
  return (<div className="space-y-3">
    <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[11px] font-black text-center">
      🌍 Charity &amp; Public Causes moved into your Global Foundation — one hub for all giving ✨
    </div>
    <FoundationView empireState={empire} onUpdateState={(s)=>{setEmpire(s);EmpireService.saveState(s);}} onBack={onBack}/>
  </div>);
};
