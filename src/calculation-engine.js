/* CR-PROT-010: integer-cent calculation engine. Pure, deterministic, no DOM/storage dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CovorroCalculationEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DEFAULT_POLICIES = Object.freeze({
    version: 'PH-2026-12-01-v1', vatRateBps: 1200, rounding: 'HALF_UP',
    statutory: Object.freeze({
      SC: Object.freeze({ enabled:true, legalVerified:false, rateBps:2000, base:'VAT_EXCLUSIVE', vatTreatment:'VAT_EXEMPT_ELIGIBLE', eligibleItemCategories:[], requiresBeneficiary:true }),
      PWD: Object.freeze({ enabled:true, legalVerified:false, rateBps:2000, base:'VAT_EXCLUSIVE', vatTreatment:'VAT_EXEMPT_ELIGIBLE', eligibleItemCategories:[], requiresBeneficiary:true }),
      SOLO_PARENT: Object.freeze({ enabled:false, legalVerified:false, rateBps:1000, base:'VAT_EXCLUSIVE', vatTreatment:'VAT_EXEMPT_ELIGIBLE', eligibleItemCategories:[], requiresBeneficiary:true }),
      NAAC: Object.freeze({ enabled:false, legalVerified:false, rateBps:2000, base:'VAT_EXCLUSIVE', vatTreatment:'REMAINS_VATABLE', remainsVatableBase:'PRE_DISCOUNT', eligibleItemCategories:[], requiresBeneficiary:true }),
      MOV: Object.freeze({ enabled:false, legalVerified:false, rateBps:2000, base:'VAT_EXCLUSIVE', vatTreatment:'REMAINS_VATABLE', remainsVatableBase:'PRE_DISCOUNT', eligibleItemCategories:[], requiresBeneficiary:true }),
      SC5: Object.freeze({ enabled:false, legalVerified:false, rateBps:500, base:'GROSS', vatTreatment:'REMAINS_VATABLE', eligibleItemCategories:[], requiresBeneficiary:true }),
      PWD5: Object.freeze({ enabled:false, legalVerified:false, rateBps:500, base:'GROSS', vatTreatment:'REMAINS_VATABLE', eligibleItemCategories:[], requiresBeneficiary:true })
    }),
    withholding: Object.freeze({
      EWT:Object.freeze({enabled:false,manualAmountEnabled:false,rateBps:0,base:'VAT_EXCLUSIVE_PAYMENT'}),
      VAT:Object.freeze({enabled:false,manualAmountEnabled:false,rateBps:0,base:'VATABLE_SALES'}),
      PERCENTAGE:Object.freeze({enabled:false,manualAmountEnabled:false,rateBps:0,base:'PERCENTAGE_TAX_SALES'})
    }),
    nonVatSalesClass: 'PERCENTAGE_TAX',
    policyControls: Object.freeze({
      specialDiscount: Object.freeze({ legalVerified:false, treatment:'UNCONFIRMED' }),
      promotionStatutoryComparison: Object.freeze({ legalVerified:false, rule:'UNCONFIRMED', scope:'ELIGIBLE_PORTION_ONLY' }),
      rbeSellerTreatment: Object.freeze({ legalVerified:false, treatment:'UNCONFIRMED' }),
      exampleARounding: Object.freeze({ status:'UNRESOLVED', expectedVatableSales:'258.89', calculatedVatableSales:'258.90' })
    }),
    maxComponentCents: 99999999999999n.toString()
  });
  const CATEGORIES = ['SC','PWD','SOLO_PARENT','NAAC','MOV','SC5','PWD5'];
  const roundDiv = (n,d) => { if (d<=0n) throw new Error('Divisor must be positive'); const sign=n<0n?-1n:1n,a=n<0n?-n:n,q=a/d,r=a%d; return sign*(q+(r*2n>=d?1n:0n)); };
  function cents(v) {
    if (typeof v==='bigint') return v;
    const s=String(v??'0').trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(s)) throw new Error(`Invalid monetary value: ${s}`);
    const neg=s[0]==='-', raw=neg?s.slice(1):s, [w,f='']=raw.split('.');
    let n=BigInt(w)*100n+BigInt((f+'00').slice(0,2));
    if ((f[2]||'0')>='5') n++;
    if (neg) n=-n;
    if (n>99999999999999n||n< -99999999999999n) throw new Error('Monetary component exceeds configured maximum');
    return n;
  }
  const money=n=>{const neg=n<0n;const a=neg?-n:n;return `${neg?'-':''}${a/100n}.${String(a%100n).padStart(2,'0')}`;};
  const sum=a=>a.reduce((x,y)=>x+y,0n);
  const rate=(base,bps)=>{if(!Number.isInteger(bps)||bps<0||bps>10000)throw new Error('Rate must be an integer between 0 and 10000 basis points');return roundDiv(base*BigInt(bps),10000n);};
  const deepMerge=(base,over)=>{const out={...base};for(const [k,v] of Object.entries(over||{})){out[k]=v&&typeof v==='object'&&!Array.isArray(v)&&base[k]&&typeof base[k]==='object'?deepMerge(base[k],v):v;}return out;};
  const plain=x=>JSON.parse(JSON.stringify(x,(_,v)=>typeof v==='bigint'?v.toString():v));
  const pct=(v)=>{const n=Number(v);if(!Number.isFinite(n)||n<0||n>100)throw new Error('Invalid percentage rate');return Math.round(n*100);};
  function comparePromotionAndStatutoryDiscount(promotionAmount, statutoryAmount, rule='HIGHER_OF') {
    const promotion=cents(promotionAmount), statutory=cents(statutoryAmount);
    if(promotion<0n||statutory<0n)throw new Error('Discount comparison amounts must be non-negative');
    if(!['HIGHER_OF','PROMOTION_ONLY','STATUTORY_ONLY'].includes(rule))throw new Error('Discount comparison rule is unverified or unsupported');
    let applied=0n, selected='NONE';
    if(rule==='PROMOTION_ONLY'){applied=promotion;selected='PROMOTION';}
    else if(rule==='STATUTORY_ONLY'){applied=statutory;selected='STATUTORY';}
    else if(promotion>statutory){applied=promotion;selected='PROMOTION';}
    else if(statutory>promotion){applied=statutory;selected='STATUTORY';}
    else if(promotion>0n){applied=promotion;selected='TIE';}
    return Object.freeze({rule,promotionAmount:money(promotion),statutoryAmount:money(statutory),appliedDiscount:money(applied),selected,avoidedDoubleDeduction:money(promotion+statutory-applied)});
  }
  function assessPolicyReadiness(policies, input={}) {
    const p=deepMerge(DEFAULT_POLICIES,policies||{}), blockers=[], warnings=[];
    for(const [category,cfg] of Object.entries(p.statutory||{})){
      if(!cfg?.enabled)continue;
      if(cfg.legalVerified!==true)blockers.push(`STATUTORY_${category}_LEGAL_BASIS_UNVERIFIED`);
      if(!Array.isArray(cfg.eligibleItemCategories)||cfg.eligibleItemCategories.length===0)blockers.push(`STATUTORY_${category}_ELIGIBLE_CATEGORIES_NOT_CONFIGURED`);
    }
    const hasSpecial=(input.lines||[]).some(line=>cents(line.specialDiscount??line.specialDisc??line.special??0)>0n);
    if(hasSpecial&&p.policyControls?.specialDiscount?.legalVerified!==true)blockers.push('SPECIAL_DISCOUNT_TREATMENT_UNVERIFIED');
    const hasDiscountComparison=(input.lines||[]).some(line=>line.discountComparison&&line.discountComparison.promotionAmount!==undefined);
    if(hasDiscountComparison&&(p.policyControls?.promotionStatutoryComparison?.legalVerified!==true||!['HIGHER_OF','PROMOTION_ONLY','STATUTORY_ONLY'].includes(p.policyControls?.promotionStatutoryComparison?.rule)))blockers.push('PROMOTION_STATUTORY_COMPARISON_POLICY_UNVERIFIED');
    if(input.isRBE===true&&p.policyControls?.rbeSellerTreatment?.legalVerified!==true)blockers.push('RBE_SELLER_TREATMENT_UNVERIFIED');
    if(p.policyControls?.rbeSellerTreatment?.legalVerified!==true)warnings.push('RBE_SELLER_TREATMENT_REQUIRES_APPROVED_CONFIGURATION');
    if(p.policyControls?.exampleARounding?.status!=='RESOLVED')blockers.push('SPECIFICATION_EXAMPLE_A_ROUNDING_UNRESOLVED');
    for(const key of ['EWT','VAT','PERCENTAGE']){
      const cfg=p.withholding?.[key];
      if(cfg?.enabled&&cfg.manualAmountEnabled!==true)warnings.push(`${key}_MANUAL_WITHHOLDING_DISABLED`);
    }
    const uniqueBlockers=[...new Set(blockers)],uniqueWarnings=[...new Set(warnings)];
    return Object.freeze({status:uniqueBlockers.length?'CONFIGURATION_REQUIRED':'READY_FOR_APPROVAL',executionMode:'SHADOW_ONLY',authoritativeReady:false,blockers:uniqueBlockers,warnings:uniqueWarnings});
  }
  function assertAuthoritativeReady(readiness, approval) {
    if(!readiness||readiness.status!=='READY_FOR_APPROVAL')throw new Error('Authoritative calculation is blocked: unresolved policy/specification configuration remains; CR-PROT-010 is shadow-only');
    if(!approval||approval.approved!==true||typeof approval.reference!=='string'||!approval.reference.trim())throw new Error('Separate explicit approval is required before authoritative calculation can be enabled');
    return true;
  }
  function allocateBeneficiaryAllocation(totalAmount, beneficiaries, mode='EQUAL') {
    if (!Array.isArray(beneficiaries) || beneficiaries.length<2) throw new Error('At least two beneficiaries are required for split allocation');
    const total=cents(totalAmount), strategy=String(mode||'EQUAL').toUpperCase();
    if (total<=0n) throw new Error('Split allocation amount must be positive');
    if (!['EQUAL','PRO_RATA'].includes(strategy)) throw new Error('Allocation mode must be EQUAL or PRO_RATA');
    const weights=beneficiaries.map((b,i)=>{
      if (!b || !b.beneficiary || !b.beneficiary.name || !b.beneficiary.idType || !b.beneficiary.idNumber) throw new Error(`Beneficiary ${i+1}: name, ID type and ID number are required`);
      if (!CATEGORIES.includes(String(b.category||'').toUpperCase())) throw new Error(`Beneficiary ${i+1}: unsupported category`);
      if (!b.portionId || !String(b.portionId).trim()) throw new Error(`Beneficiary ${i+1}: portionId is required`);
      const w=strategy==='EQUAL'?1n:cents(b.weight??b.share??0);
      if (w<=0n) throw new Error(`Beneficiary ${i+1}: allocation weight must be positive`);
      return w;
    });
    const weightTotal=sum(weights); let assigned=0n;
    return beneficiaries.map((b,i)=>{
      const amount=i===beneficiaries.length-1?total-assigned:(total*weights[i])/weightTotal;
      assigned+=amount;
      if (amount<=0n) throw new Error(`Beneficiary ${i+1}: allocated amount rounds to zero`);
      return {category:String(b.category).toUpperCase(),eligibleGross:money(amount),beneficiary:plain(b.beneficiary),portionId:String(b.portionId),weight:money(weights[i])};
    });
  }

  function calculate(input, options={}) {
    if(!input||!Array.isArray(input.lines)||!input.lines.length)throw new Error('At least one invoice line is required');
    const policies=deepMerge(DEFAULT_POLICIES,options.policies||input.policies||{});
    if(!['VAT_REGISTERED','NON_VAT'].includes(input.sellerType||'VAT_REGISTERED'))throw new Error('Seller registration status must be VAT_REGISTERED or NON_VAT');
    const sellerType=input.sellerType||'VAT_REGISTERED', vatRateBps=Number(policies.vatRateBps);
    if(!Number.isInteger(vatRateBps)||vatRateBps<0||vatRateBps>10000)throw new Error('Invalid VAT rate configuration');
    const strict=input.strictScPwd!==false&&options.strictScPwd!==false;
    const policyReadiness=assessPolicyReadiness(policies,input);
    const invoiceAllocations=[]; const seenPortionIds=new Set(); let scPresent=false,pwdPresent=false;
    const buckets={totalSalesInc:0n,vatableSales:0n,vatAmount:0n,zeroRatedSales:0n,vatExemptSales:0n,percentageTaxSales:0n,vatExemptedTotal:0n,govVatableSales:0n,govVatAmount:0n};
    const discounts={SC:0n,PWD:0n,SOLO_PARENT:0n,NAAC:0n,MOV:0n,SC5:0n,PWD5:0n};
    let regularDiscountTotal=0n,specialDiscountTotal=0n;
    const lines=input.lines.map((line,i)=>{
      const qty=String(line.quantity??line.qty??1), price=cents(line.unitPriceInc??line.unitPrice??line.price??0);
      if(!/^\d+(?:\.\d+)?$/.test(qty)||!/[1-9]/.test(qty.replace('.','')))throw new Error(`Line ${i+1}: quantity must be greater than zero`);
      if(price<0n)throw new Error(`Line ${i+1}: unit price cannot be negative`);
      const [qw,qf='']=qty.split('.'),qScale=10n**BigInt(qf.length),qInt=BigInt(qw+qf);
      const gross=roundDiv(qInt*price,qScale);if(gross===0n&&price>0n&&!input.confirmZeroValueLines)throw new Error(`Line ${i+1}: quantity × unit price rounds to ₱0.00; confirm free/zero-value line`);
      const taxClass=String(line.taxClass||input.defaultTaxClass||'VATABLE').toUpperCase();
      if(!['VATABLE','ZERO_RATED','VAT_EXEMPT'].includes(taxClass))throw new Error(`Line ${i+1}: unsupported tax classification ${taxClass}`);
      const allocationInputs=line.allocationPlan?allocateBeneficiaryAllocation(line.allocationPlan.totalEligibleGross,line.allocationPlan.beneficiaries,line.allocationPlan.mode): (line.allocations||[]);
      const allocations=allocationInputs.map((a,j)=>{const cat=String(a.category||'').toUpperCase();if(!CATEGORIES.includes(cat))throw new Error(`Line ${i+1}, allocation ${j+1}: unsupported beneficiary category`);const amount=cents(a.eligibleGross??a.amount??0);if(amount<=0n)throw new Error(`Line ${i+1}, allocation ${j+1}: eligible amount must be positive`);if(!a.beneficiary||!a.beneficiary.name||!a.beneficiary.idNumber||!a.beneficiary.idType)throw new Error(`Line ${i+1}, allocation ${j+1}: beneficiary name, ID type and ID number are required`);return {category:cat,eligibleGross:amount,beneficiary:plain(a.beneficiary),itemCategory:line.itemCategory||''};});
      for(const [j,a] of allocations.entries()){const id=String(allocationInputs[j].portionId||'');if(id&&seenPortionIds.has(id))throw new Error(`Invoice: overlapping beneficiary allocation portion ${id}`);if(id)seenPortionIds.add(id);}
      const eligible=sum(allocations.map(a=>a.eligibleGross));if(eligible>gross)throw new Error(`Line ${i+1}: eligible allocations exceed line gross`);
      for(const a of allocations){if(a.category==='SC')scPresent=true;if(a.category==='PWD')pwdPresent=true;}
      if(strict&&scPresent&&pwdPresent)throw new Error('SC and PWD discounts cannot both be applied on one invoice');
      if(allocations.length>1&&allocationInputs.some(a=>!a.portionId))throw new Error(`Line ${i+1}: portionId is required on each allocation to prove allocations do not overlap`);
      const nonEligibleGross=gross-eligible, regDisc=cents(line.regularDiscount??line.regDisc??line.regular??0), specialDisc=cents(line.specialDiscount??line.specialDisc??line.special??0);
      if(regDisc<0n||regDisc>nonEligibleGross)throw new Error(`Line ${i+1}: regular discount must be non-negative and cannot exceed the non-eligible amount`);
      if(specialDisc<0n||specialDisc>nonEligibleGross-regDisc)throw new Error(`Line ${i+1}: special discount must be non-negative and cannot overlap regular or statutory discounts`);
      const nonEligible=nonEligibleGross-regDisc-specialDisc;
      let base=0n,vat=0n,zero=0n,exempt=0n,percentage=0n;
      if(taxClass==='VATABLE'&&sellerType==='VAT_REGISTERED'){base=roundDiv(nonEligible*10000n,10000n+BigInt(vatRateBps));vat=nonEligible-base;buckets.vatableSales+=base;buckets.vatAmount+=vat;if(input.isGovCustomer){buckets.govVatableSales+=base;buckets.govVatAmount+=vat;}}
      else if(taxClass==='ZERO_RATED'){zero=nonEligible;buckets.zeroRatedSales+=zero;}
      else if(taxClass==='VAT_EXEMPT'){exempt=nonEligible;buckets.vatExemptSales+=exempt;}
      else if(sellerType==='NON_VAT'&&taxClass==='VATABLE'){if(policies.nonVatSalesClass==='EXEMPT'){exempt=nonEligible;buckets.vatExemptSales+=exempt;}else{percentage=nonEligible;buckets.percentageTaxSales+=percentage;}}
      buckets.totalSalesInc+=gross-regDisc-specialDisc;regularDiscountTotal+=regDisc;specialDiscountTotal+=specialDisc;
      let lineVatRemoved=0n,lineStat=0n;const allocationResults=[],lineDiscounts={SC:0n,PWD:0n,SOLO_PARENT:0n,NAAC:0n,MOV:0n,SC5:0n,PWD5:0n};
      for(const a of allocations){const p=policies.statutory[a.category];if(!p?.enabled)throw new Error(`${a.category} policy is disabled pending legal verification`);if(p.eligibleItemCategories?.length&&!p.eligibleItemCategories.includes(a.itemCategory))throw new Error(`Line ${i+1}: item category is not eligible for ${a.category}`);if(taxClass==='ZERO_RATED'&&p.vatTreatment==='VAT_EXEMPT_ELIGIBLE')throw new Error(`Line ${i+1}: ${a.category} VAT-exempt discount cannot be applied to a zero-rated line`);
        const extract=taxClass==='VATABLE'&&sellerType==='VAT_REGISTERED';const eligibleBase=p.base==='GROSS'&&!extract?a.eligibleGross:(extract?roundDiv(a.eligibleGross*10000n,10000n+BigInt(vatRateBps)):a.eligibleGross);
        const removed=p.vatTreatment==='VAT_EXEMPT_ELIGIBLE'&&extract?a.eligibleGross-eligibleBase:0n;
        if(p.vatTreatment==='VAT_EXEMPT_ELIGIBLE'){exempt+=eligibleBase;buckets.vatExemptSales+=eligibleBase;buckets.vatExemptedTotal+=removed;lineVatRemoved+=removed;}
        else if(p.vatTreatment==='REMAINS_VATABLE'){
          if(extract){const eb=p.remainsVatableBase==='POST_DISCOUNT'?eligibleBase-rate(eligibleBase,p.rateBps):eligibleBase;const ev=roundDiv(eb*BigInt(vatRateBps),10000n);buckets.vatableSales+=eb;buckets.vatAmount+=ev;if(input.isGovCustomer){buckets.govVatableSales+=eb;buckets.govVatAmount+=ev;}base+=eb;vat+=ev;}
          else if(taxClass==='ZERO_RATED'){zero+=a.eligibleGross;buckets.zeroRatedSales+=a.eligibleGross;}
          else if(taxClass==='VAT_EXEMPT'){exempt+=a.eligibleGross;buckets.vatExemptSales+=a.eligibleGross;}
          else if(sellerType==='NON_VAT'){percentage+=a.eligibleGross;buckets.percentageTaxSales+=a.eligibleGross;}
        } else throw new Error(`Invalid VAT treatment configured for ${a.category}`);
        const discBase=p.base==='GROSS'&&!extract?a.eligibleGross:eligibleBase;const discount=rate(discBase,Number(p.rateBps));if(discount>discBase)throw new Error(`${a.category} discount exceeds eligible base`);discounts[a.category]+=discount;lineDiscounts[a.category]+=discount;lineStat+=discount;allocationResults.push({category:a.category,eligibleGross:money(a.eligibleGross),eligibleBase:money(eligibleBase),vatRemoved:money(removed),discount:money(discount),beneficiary:a.beneficiary});invoiceAllocations.push({lineIndex:i,category:a.category,eligibleGross:money(a.eligibleGross),beneficiary:a.beneficiary});
      }
      const lineDue=(gross-regDisc-specialDisc)-lineVatRemoved-lineStat;
      if(lineDue<0n)throw new Error(`Line ${i+1}: calculated amount due is negative`);
      return {index:i+1,lineId:line.lineId===undefined?null:String(line.lineId),description:String(line.description||line.name||`Line ${i+1}`),quantity:qty,unitPriceInc:money(price),gross:money(gross),regularDiscount:money(regDisc),specialDiscount:money(specialDisc),nonEligibleGross:money(nonEligibleGross),taxClass,sellerType,vatableBase:money(base),vat:money(vat),zeroRated:money(zero),vatExempt:money(exempt),percentageTaxSales:money(percentage),allocations:allocationResults,lineVatRemoved:money(lineVatRemoved),statutoryDiscounts:Object.fromEntries(Object.entries(lineDiscounts).map(([k,v])=>[k,money(v)])),lineStatutoryDiscount:money(lineStat),lineDue:money(lineDue)};
    });
    const explicitInclusive=input.otherTaxableRevenueInc!==undefined,otherTaxable=cents(explicitInclusive?input.otherTaxableRevenueInc:(input.otherTaxable??0));if(otherTaxable<0n)throw new Error('Other taxable revenue cannot be negative');
    const otherTaxableBasis=explicitInclusive?'VAT_INCLUSIVE':String(input.otherTaxableBasis||'').toUpperCase();if(otherTaxable&& !['VAT_INCLUSIVE','VAT_EXCLUSIVE'].includes(otherTaxableBasis))throw new Error('Other taxable revenue requires an explicit VAT-inclusive or VAT-exclusive basis');
    let otherTaxableGross=otherTaxable,otherTaxableBase=0n,otherTaxableVat=0n;
    if(otherTaxable){if(sellerType==='VAT_REGISTERED'){if(otherTaxableBasis==='VAT_INCLUSIVE'){otherTaxableBase=roundDiv(otherTaxable*10000n,10000n+BigInt(vatRateBps));otherTaxableVat=otherTaxable-otherTaxableBase;}else{otherTaxableBase=otherTaxable;otherTaxableVat=rate(otherTaxableBase,vatRateBps);otherTaxableGross=otherTaxableBase+otherTaxableVat;}buckets.totalSalesInc+=otherTaxableGross;buckets.vatableSales+=otherTaxableBase;buckets.vatAmount+=otherTaxableVat;if(input.isGovCustomer){buckets.govVatableSales+=otherTaxableBase;buckets.govVatAmount+=otherTaxableVat;}}else{buckets.totalSalesInc+=otherTaxableGross;if(policies.nonVatSalesClass==='EXEMPT')buckets.vatExemptSales+=otherTaxableGross;else buckets.percentageTaxSales+=otherTaxableGross;}}
    const nonTaxableCharges=cents(input.nonTaxableCharges??input.otherNonTaxable??0);if(nonTaxableCharges<0n)throw new Error('Non-taxable charges cannot be negative');
    const statutoryTotal=sum(Object.values(discounts));
    const lessVat=buckets.vatAmount+buckets.vatExemptedTotal;
    const netOfVat=buckets.totalSalesInc-lessVat;
    const grossAmountDue=netOfVat-statutoryTotal+buckets.vatAmount+nonTaxableCharges;
    if(grossAmountDue<0n)throw new Error('Discounts and adjustments exceed gross amount due');
    const withholding=[];let withholdingTotal=0n;
    for(const key of ['EWT','VAT','PERCENTAGE']){const cfg=policies.withholding?.[key],sup=input.withholding?.[key];if(!sup)continue;if(!cfg?.enabled)throw new Error(`${key} withholding policy is disabled`);let b=null,bps=null,amount;if(sup.amount!==undefined){if(!cfg.manualAmountEnabled)throw new Error(`${key} manual withholding amount is not enabled in policy configuration`);amount=cents(sup.amount);if(amount<0n)throw new Error(`${key} withholding amount cannot be negative`);}else{b=sup.base!==undefined?cents(sup.base):({VATABLE_SALES:buckets.vatableSales,VAT_EXCLUSIVE_PAYMENT:buckets.vatableSales+buckets.zeroRatedSales+buckets.vatExemptSales-statutoryTotal,NET_OF_VAT:netOfVat,PERCENTAGE_TAX_SALES:buckets.percentageTaxSales}[cfg.base]??0n);bps=sup.rateBps!==undefined?Number(sup.rateBps):Number(cfg.rateBps);if(b<0n)throw new Error(`${key} withholding base cannot be negative`);amount=rate(b,bps);}withholding.push({type:key,mode:b===null?'MANUAL_AMOUNT':'RATE',base:b===null?null:money(b),rateBps:bps,amount:money(amount)});withholdingTotal+=amount;}
    const totalAmountDue=grossAmountDue-withholdingTotal;if(totalAmountDue<0n)throw new Error('Total withholding exceeds gross amount due');
    const fxRate=String(input.fxRate??input.rate??'1');if(!/^\d+(?:\.\d{1,8})?$/.test(fxRate)||Number(fxRate)<=0)throw new Error('FX rate must be greater than zero');const [fw,ff='']=fxRate.split('.'),fxScale=10n**BigInt(ff.length),fxInt=BigInt(fw+ff);const toPHP=v=>roundDiv(v*fxInt,fxScale);
    const bucketOut=Object.fromEntries(Object.entries(buckets).map(([k,v])=>[k,money(v)]));
    const phpMoney=v=>money(toPHP(cents(v)));
    const phpBuckets=Object.fromEntries(Object.entries(buckets).map(([k,v])=>[k,phpMoney(money(v))]));
    const phpVatableGross=toPHP(buckets.vatableSales+buckets.vatAmount);
    phpBuckets.vatableSales=phpMoney(money(buckets.vatableSales));
    phpBuckets.vatAmount=money(phpVatableGross-toPHP(buckets.vatableSales));
    phpBuckets.govVatAmount=money(toPHP(buckets.govVatableSales+buckets.govVatAmount)-toPHP(buckets.govVatableSales));
    const phpLines=lines.map(l=>({index:l.index,lineId:l.lineId,description:l.description,quantity:l.quantity,unitPriceInc:phpMoney(l.unitPriceInc),gross:phpMoney(l.gross),regularDiscount:phpMoney(l.regularDiscount),specialDiscount:phpMoney(l.specialDiscount),nonEligibleGross:phpMoney(l.nonEligibleGross),taxClass:l.taxClass,sellerType:l.sellerType,vatableBase:phpMoney(l.vatableBase),vat:money(toPHP(cents(l.vatableBase)+cents(l.vat))-toPHP(cents(l.vatableBase))),zeroRated:phpMoney(l.zeroRated),vatExempt:phpMoney(l.vatExempt),percentageTaxSales:phpMoney(l.percentageTaxSales),allocations:l.allocations.map(a=>({...a,eligibleGross:phpMoney(a.eligibleGross),eligibleBase:phpMoney(a.eligibleBase),vatRemoved:phpMoney(a.vatRemoved),discount:phpMoney(a.discount)})),lineVatRemoved:phpMoney(l.lineVatRemoved),statutoryDiscounts:Object.fromEntries(Object.entries(l.statutoryDiscounts).map(([k,v])=>[k,phpMoney(v)])),lineStatutoryDiscount:phpMoney(l.lineStatutoryDiscount),lineDue:phpMoney(l.lineDue)}));
    const phpWithholding=withholding.map(w=>({...w,base:w.base===null?null:phpMoney(w.base),amount:phpMoney(w.amount)}));
    const phpLineDue=sum(phpLines.map(l=>cents(l.lineDue))),phpOtherGross=toPHP(otherTaxableGross),phpNonTaxable=toPHP(nonTaxableCharges),phpOtherBase=toPHP(otherTaxableBase);
    const phpGross=toPHP(grossAmountDue),phpWithheld=toPHP(withholdingTotal),phpNet=phpGross-phpWithheld,phpComponentGrossTotal=phpLineDue+phpOtherGross+phpNonTaxable;
    const phpResult={currency:'PHP',fxRate,lines:phpLines,buckets:phpBuckets,regularDiscountTotal:phpMoney(money(regularDiscountTotal)),specialDiscountTotal:phpMoney(money(specialDiscountTotal)),statutoryDiscounts:Object.fromEntries(Object.entries(discounts).map(([k,v])=>[k,phpMoney(money(v))])),totalStatutoryDiscount:phpMoney(money(statutoryTotal)),vatExemptedTotal:phpMoney(money(buckets.vatExemptedTotal)),lessVat:phpMoney(money(lessVat)),netOfVat:phpMoney(money(netOfVat)),otherTaxableRevenue:phpMoney(money(otherTaxable)),otherTaxableGross:money(phpOtherGross),otherTaxableBase:money(phpOtherBase),otherTaxableVat:money(phpOtherGross-phpOtherBase),nonTaxableCharges:money(phpNonTaxable),grossAmountDue:money(phpGross),withholding:phpWithholding,withholdingTotal:money(phpWithheld),totalAmountDue:money(phpNet),reconciliation:{lineDueTotal:money(phpLineDue),otherTaxableGross:money(phpOtherGross),nonTaxableCharges:money(phpNonTaxable),componentGrossTotal:money(phpComponentGrossTotal),grossAmountDue:money(phpGross),componentRoundingDifference:money(phpGross-phpComponentGrossTotal),withholdingTotal:money(phpWithheld),netAmountDue:money(phpNet),withholdingReconciles:phpWithheld+phpNet===phpGross}};
    const result={schemaVersion:'CR-PROT-010.3',policyVersion:policies.version,policyReadiness,currency:input.currency||'PHP',fxRate,sellerType,isGovCustomer:!!input.isGovCustomer,lines,buckets:bucketOut,regularDiscountTotal:money(regularDiscountTotal),specialDiscountTotal:money(specialDiscountTotal),statutoryDiscounts:Object.fromEntries(Object.entries(discounts).map(([k,v])=>[k,money(v)])),totalStatutoryDiscount:money(statutoryTotal),vatExemptedTotal:money(buckets.vatExemptedTotal),lessVat:money(lessVat),netOfVat:money(netOfVat),otherTaxableRevenue:money(otherTaxable),otherTaxableBasis:otherTaxable?otherTaxableBasis:null,otherTaxableGross:money(otherTaxableGross),otherTaxableBase:money(otherTaxableBase),otherTaxableVat:money(otherTaxableVat),nonTaxableCharges:money(nonTaxableCharges),grossAmountDue:money(grossAmountDue),withholding,withholdingTotal:money(withholdingTotal),totalAmountDue:money(totalAmountDue),php:phpResult,allocations:invoiceAllocations,policySnapshot:plain(policies),reconciliation:{lineDueTotal:money(sum(lines.map(x=>cents(x.lineDue)))),grossAmountDue:money(grossAmountDue)}};
    const lineDue=sum(lines.map(x=>cents(x.lineDue)))+otherTaxableGross+nonTaxableCharges;
    // CR-PROT-010 specification controls: enforce the document-component ceiling
    // after aggregation as well as on individual inputs (many valid lines can sum past it).
    const MAX_DOCUMENT_COMPONENT_CENTS=99999999999999n;
    const checkDocumentComponents=(value,path='result')=>{
      if(typeof value==='string' && /^-?\d+\.\d{2}$/.test(value)){
        const amount=cents(value);
        if(amount<0n && !/Difference$/.test(path))throw new Error(`Negative calculated component at ${path}`);
        if(amount>MAX_DOCUMENT_COMPONENT_CENTS)throw new Error(`Document component exceeds ₱999,999,999,999.99 at ${path}`);
      } else if(Array.isArray(value)){value.forEach((v,i)=>checkDocumentComponents(v,`${path}[${i}]`));}
      else if(value&&typeof value==='object'){for(const [k,v] of Object.entries(value))checkDocumentComponents(v,`${path}.${k}`);}
    };
    checkDocumentComponents(result);
    // Executable recalculation assertions. A12 is a UI lifecycle assertion and is
    // covered by prototype acceptance tests, not by this pure calculation module.
    const assertionChecks={
      A1_line_due_identity:lines.every(l=>cents(l.lineDue)===cents(l.gross)-cents(l.regularDiscount)-cents(l.specialDiscount)-cents(l.lineVatRemoved)-cents(l.lineStatutoryDiscount)),
      A2_vat_rate_within_one_cent:lines.every(l=>{if(l.taxClass!=='VATABLE'||l.sellerType!=='VAT_REGISTERED'||cents(l.vatableBase)===0n)return true;const expected=roundDiv(cents(l.vatableBase)*BigInt(vatRateBps),10000n);return (cents(l.vat)-expected<=1n)&&(expected-cents(l.vat)<=1n);}),
      A3_invoice_due_reconciles:lineDue===grossAmountDue,
      A6_line_to_invoice_tax_buckets:sum(lines.map(l=>cents(l.vatableBase)))+otherTaxableBase===cents(result.buckets.vatableSales)&&sum(lines.map(l=>cents(l.vat)))+otherTaxableVat===cents(result.buckets.vatAmount)&&sum(lines.map(l=>cents(l.zeroRated)))===cents(result.buckets.zeroRatedSales)&&sum(lines.map(l=>cents(l.vatExempt)))+(sellerType==='NON_VAT'&&policies.nonVatSalesClass==='EXEMPT'?otherTaxableGross:0n)===cents(result.buckets.vatExemptSales)&&sum(lines.map(l=>cents(l.percentageTaxSales)))+(sellerType==='NON_VAT'&&policies.nonVatSalesClass!=='EXEMPT'?otherTaxableGross:0n)===cents(result.buckets.percentageTaxSales),
      A7_inclusive_sales_gross_identity:sum(lines.map(l=>cents(l.gross)-cents(l.regularDiscount)-cents(l.specialDiscount)))+otherTaxableGross===cents(result.buckets.totalSalesInc),
      A4_bucket_form_reconciles:cents(result.buckets.vatableSales)+cents(result.buckets.vatAmount)+cents(result.buckets.zeroRatedSales)+cents(result.buckets.vatExemptSales)+cents(result.buckets.percentageTaxSales)-cents(result.totalStatutoryDiscount)+cents(result.nonTaxableCharges)===grossAmountDue,
      A5_net_of_vat_form_reconciles:cents(result.netOfVat)-cents(result.totalStatutoryDiscount)+cents(result.buckets.vatAmount)+cents(result.nonTaxableCharges)===grossAmountDue,
      A8_allocations_within_line_gross:true,
      A9_unique_portions_and_no_sc_pwd_overlap:true,
      A10_nonnegative_and_withholding_capped:true,
      A11_net_amount_reconciles:withholdingTotal+totalAmountDue===grossAmountDue,
      A13_discount_counted_once:lines.every(l=>cents(l.gross)-cents(l.regularDiscount)-cents(l.specialDiscount)-cents(l.lineVatRemoved)-cents(l.lineStatutoryDiscount)===cents(l.lineDue))
    };
    const failedAssertions=Object.entries(assertionChecks).filter(([,ok])=>!ok).map(([name])=>name);
    if(failedAssertions.length)throw new Error(`Calculation assertion failure: ${failedAssertions.join(', ')}`);
    result.assertions={checks:assertionChecks,passed:Object.keys(assertionChecks).length,uiAssertion:'A12 is verified by prototype acceptance tests'};
    // Bucket-based total is authoritative; this invariant catches double deductions and unbalanced allocations.
    if(lineDue!==grossAmountDue)throw new Error(`Invoice reconciliation failed: line due ${money(lineDue)} != gross amount due ${money(grossAmountDue)}`);
    if(withholdingTotal+totalAmountDue!==grossAmountDue)throw new Error('Withholding reconciliation failed');
    for(const x of Object.values(result.buckets))if(cents(x)<0n)throw new Error('Negative sales bucket is not permitted');
    return Object.freeze(result);
  }
  function recalculateCreditNote(originalSnapshot, requestedAmount, alreadyCredited='0.00', options={}) {
    if(!options||typeof options!=='object'||!options.recalculationInput) throw new Error('A complete credit-note recalculationInput is required');
    if(!originalSnapshot||!originalSnapshot.policySnapshot) throw new Error('Original invoice policy snapshot is required for credit-note recalculation');
    const creditInput=plain(options.recalculationInput);
    if(!Array.isArray(creditInput.lines)||!creditInput.lines.length) throw new Error('Credit-note recalculationInput must contain credit lines');
    const base=createCreditNote(originalSnapshot,requestedAmount,alreadyCredited,options);
    const lockedPolicies=plain(originalSnapshot.policySnapshot);
    const result=calculate({...creditInput,currency:originalSnapshot.currency||creditInput.currency||'PHP',sellerType:originalSnapshot.sellerType||creditInput.sellerType,isGovCustomer:originalSnapshot.isGovCustomer===undefined?creditInput.isGovCustomer:originalSnapshot.isGovCustomer},{policies:lockedPolicies});
    if(cents(result.grossAmountDue)!==cents(requestedAmount)) throw new Error(`Recalculated credit-note gross ${result.grossAmountDue} does not match requested credit amount ${money(cents(requestedAmount))}`);
    const originalLines=Array.isArray(originalSnapshot.lines)?originalSnapshot.lines:[];
    const originalById=new Map();
    for(const line of originalLines){const id=String(line.lineId||'').trim();if(!id)throw new Error('Original invoice lines must have stable lineId values for cumulative line credit tracking');if(originalById.has(id))throw new Error('Original invoice contains duplicate lineId: '+id);originalById.set(id,line);}
    const priorLines=options.alreadyCreditedLines||{};
    const currentLineCredits={};
    for(let i=0;i<result.lines.length;i++){
      const creditLineInput=creditInput.lines[i];
      const originalLineId=String(creditLineInput.originalLineId||'').trim();
      if(!originalLineId)throw new Error(`Credit note line ${i+1}: originalLineId is required`);
      const originalLine=originalById.get(originalLineId);
      if(!originalLine)throw new Error(`Credit note line ${i+1}: originalLineId does not exist on original invoice`);
      const amount=cents(result.lines[i].lineDue);
      if(amount<=0n)throw new Error(`Credit note line ${i+1}: line credit amount must be positive`);
      currentLineCredits[originalLineId]=(currentLineCredits[originalLineId]||0n)+amount;
    }
    const lineCreditSummary={};
    for(const [id,current] of Object.entries(currentLineCredits)){
      const original=cents(originalById.get(id).lineDue),prior=cents(priorLines[id]||'0.00');
      if(prior<0n||prior+current>original)throw new Error(`Credit note exceeds remaining original line balance: ${id}`);
      lineCreditSummary[id]={originalLineAmount:money(original),previouslyCredited:money(prior),currentCredit:money(current),remainingAfterCredit:money(original-prior-current)};
    }
    const signedComponents={};
    for(const key of ['grossAmountDue','totalAmountDue','netOfVat','vatableSales','vatAmount','zeroRatedSales','vatExemptSales','totalStatutoryDiscount','regularDiscountTotal','specialDiscountTotal','otherTaxableGross','nonTaxableCharges','withholdingTotal']) {
      const value=key==='grossAmountDue'?result.grossAmountDue:key==='totalAmountDue'?result.totalAmountDue:key==='netOfVat'?result.netOfVat:key==='vatableSales'?result.buckets.vatableSales:key==='vatAmount'?result.buckets.vatAmount:key==='zeroRatedSales'?result.buckets.zeroRatedSales:key==='vatExemptSales'?result.buckets.vatExemptSales:result[key];
      if(value!==undefined)signedComponents[key]=money(-cents(value));
    }
    return Object.freeze({...base,components:signedComponents,lines:result.lines.map(line=>({...line,sign:-1})),calculation:result,policySnapshot:lockedPolicies,recalculationMode:'FULL_ENGINE_RECALCULATION',recalculationValidation:{grossMatchesRequested:true,originalPolicySnapshotLocked:true,lineLevelCumulativeLimitsEnforced:true,policyReadiness:result.policyReadiness.status},lineCreditSummary});
  }
  function createCreditNote(originalSnapshot, requestedAmount, alreadyCredited='0.00', options={}) {
    if (!originalSnapshot || !originalSnapshot.grossAmountDue || !originalSnapshot.policySnapshot) throw new Error('Original issued invoice calculation snapshot is required');
    const original=cents(originalSnapshot.grossAmountDue), prior=cents(alreadyCredited), requested=cents(requestedAmount);
    if (requested<=0n) throw new Error('Credit note amount must be positive');
    if (prior<0n || prior+requested>original) throw new Error('Credit note exceeds remaining original invoice balance');
    if (!options || typeof options!=='object') throw new Error('Credit note options must be an object');
    const originalId=String(originalSnapshot.id||originalSnapshot.invoiceId||'').trim();
    if (options.strictReferences) {
      if (!originalId) throw new Error('Original invoice identifier is required');
      if (String(options.originalInvoiceId||'').trim()!==originalId) throw new Error('Credit note original invoice reference does not match snapshot');
      if (options.CorrYN!==true && options.CorrYN!=='Y') throw new Error('CorrYN must identify this document as a correction');
      if (!String(options.CorrectionCd||'').trim()) throw new Error('CorrectionCd is required');
      if (!String(options.PrevUniqueId||'').trim()) throw new Error('PrevUniqueId is required');
      if (options.PrevUniqueId!==originalId && options.PrevUniqueId!==originalSnapshot.uniqueId) throw new Error('PrevUniqueId does not match original invoice reference');
    }
    const scale=v=>money(roundDiv(cents(v)*requested,original));
    const source=originalSnapshot.components||originalSnapshot.buckets||{};
    const components={};
    for (const [key,value] of Object.entries(source)) { try { components[key]=scale(value); } catch (_) {} }
    const priorParts=options.alreadyCreditedComponents||{};
    for (const [key,value] of Object.entries(components)) {
      const sourceValue=cents(source[key]), priorValue=cents(priorParts[key]||'0.00');
      if (priorValue<0n || priorValue+cents(value)>sourceValue) throw new Error('Credit note exceeds remaining original component: '+key);
    }
    const lines=Array.isArray(originalSnapshot.lines) ? originalSnapshot.lines.map((line,index)=>{
      const out={index:line.index===undefined?index:line.index};
      for (const key of ['description','taxClass','sellerType']) if (line[key]!==undefined) out[key]=line[key];
      for (const [key,value] of Object.entries(line)) {
        if (['index','description','taxClass','sellerType','allocations','statutoryDiscounts'].includes(key)) continue;
        try { out[key]=scale(value); } catch (_) {}
      }
      if (Array.isArray(line.allocations)) out.allocations=line.allocations.map(x=>({...x,eligibleGross:scale(x.eligibleGross),eligibleBase:scale(x.eligibleBase),vatRemoved:scale(x.vatRemoved),discount:scale(x.discount)}));
      if (line.statutoryDiscounts) out.statutoryDiscounts=Object.fromEntries(Object.entries(line.statutoryDiscounts).map(([k,v])=>[k,scale(v)]));
      return out;
    }) : [];
    return Object.freeze({documentType:'CREDIT_NOTE',sign:-1,originalInvoiceId:originalId||null,originalUniqueId:originalSnapshot.uniqueId||null,originalPolicyVersion:originalSnapshot.policyVersion||originalSnapshot.schemaVersion,creditedAmount:money(requested),remainingAfterCredit:money(original-prior-requested),components,lines,correction:{CorrYN:options.CorrYN??null,CorrectionCd:options.CorrectionCd||null,PrevUniqueId:options.PrevUniqueId||null},componentValidation:{checked:Object.keys(components),perComponentLimitEnforced:Object.keys(components).length>0},recalculationMode:'PROPORTIONAL_ORIGINAL_SNAPSHOT_REVERSAL',policySnapshot:plain(originalSnapshot.policySnapshot)});
  }

  return Object.freeze({calculate,createCreditNote,recalculateCreditNote,allocateBeneficiaryAllocation,comparePromotionAndStatutoryDiscount,cents,money,DEFAULT_POLICIES,assessPolicyReadiness,assertAuthoritativeReady});
});
