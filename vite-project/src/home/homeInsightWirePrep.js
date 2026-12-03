/**
 * Home insight wire contract — Task 151/175.
 * Primary triad lives on YdsHomePage (diagnose CORE+Panic, execute DBB).
 * YdsHomeInsightMount remains available but is not the Home owner of the triad.
 */

export const HOME_INSIGHT_WIRE_PLAN = Object.freeze({
  status: "WIRED_ON_YDS_HOME_PAGE",
  approval_task: 175,
  blocked_by: null,
  target_component: "vite-project/src/components/home/YdsHomeInsightPanel.jsx",
  mount_component: "vite-project/src/components/home/YdsHomeInsightMount.jsx",
  home_page: "vite-project/src/pages/YdsHomePage.jsx",
  triad_owner: "YdsHomePage",
  soft_state_on_home: false,
  soft_state_note: "Research-only — softState forced null in mount",
  props: {
    bundle: "HomeInsightBundle | null",
    loading: "boolean",
    error: "string | null",
    entitlement: "{ audience, detailAccess } optional",
  },
  combined_score_policy: "always null until calibrated formula approved",
  buy_amount_policy: "always null",
  score_averaging: false,
  dbb_offsets_risk: false,
  wired_to_yds_home_page: true,
  three_engine_roles: {
    core: "중장기 구조적 신용 위험",
    panic: "단기 시장 공포 · VIX/CNN/Put-Call only",
    dbb: "저점 매수 기회·실행 · does not offset risk",
  },
})

export function getHomeInsightWirePlan() {
  return { ...HOME_INSIGHT_WIRE_PLAN }
}
