import {describe,it,expect} from 'vitest';
import {draftPrivacy,draftTerms,fillAnswers,legalGaps,legalBlocks,inlinePieces,legalLive} from '../lib/legal';
import {defaultSiteContent,publicContent} from '../lib/site-content';

const c={...defaultSiteContent,depositAmount:'£10'};
const answers={legalEntity:'a sole trader, Jane Example, trading as Test Salon',contactAddress:'1 High Street, Town, AB1 2CD',retention:'Client records are kept for 7 years after the last visit.',cancellation:'Please give 24 hours notice.',processors:'SumUp (payments), Google Gmail (email), Fresha (diary)'};

describe('legal drafts',()=>{
  it('starts with gaps for every answer and for owner-only facts',()=>{
    const p=draftPrivacy(c), t=draftTerms(c);
    for(const k of ['legalEntity','contactAddress','retention','processors'])expect(p).toContain(`{{${k}}}`);
    expect(t).toContain('{{cancellation}}');
    expect(legalGaps(p).length).toBeGreaterThan(4);
    expect(t).toContain('£10');
  });
  it('fills answers, lists data holders as bullets, and leaves unanswered gaps',()=>{
    const p=fillAnswers(draftPrivacy(c),{...answers,retention:''});
    expect(p).toContain('a sole trader, Jane Example');
    expect(p).toContain('- SumUp (payments)\n- Google Gmail (email)\n- Fresha (diary)');
    expect(p).toContain('{{retention}}');
    expect(legalGaps(p).some(g=>/How long records are kept/.test(g))).toBe(true);
  });
  it('has nothing left once every gap is filled',()=>{
    let t=fillAnswers(draftTerms(c),answers).replace(/\[[^\]]+\]/g,'Settled.');
    expect(legalGaps(t)).toEqual([]);
    t+='\n[Emma to confirm: something new]';
    expect(legalGaps(t)).toEqual(['Emma to confirm: something new']);
  });
  it('renders headings, paragraphs, lists and bold safely',()=>{
    const b=legalBlocks('## Who\nLine one\nline two\n\n- **a** thing\n- b <script>x</script>\n\nEnd');
    expect(b).toEqual([{kind:'h',text:'Who'},{kind:'p',text:'Line one line two'},{kind:'ul',items:['**a** thing','b <script>x</script>']},{kind:'p',text:'End'}]);
    expect(inlinePieces('**a** thing')).toEqual([{text:'a',bold:true},{text:' thing',bold:false}]);
  });
  it('keeps drafts private until published',()=>{
    const draft={...c,privacyPolicy:'x',termsText:'y'};
    expect(publicContent(draft).privacyPolicy).toBeUndefined();
    expect(legalLive(draft)).toBe(false);
    const live={...draft,legalPublished:true};
    expect(publicContent(live).privacyPolicy).toBe('x');
    expect(legalLive(live)).toBe(true);
  });
});
