export const FIELD_OBJECTIVES = {
  outskirts: {
    name: '校外撤离废墟',
    terminals: [{ id: 'outskirts-purifier', name: '辐射净化终端', x: 16, z: 20, cost: 3 }, { id: 'outskirts-relay', name: '撤离信标修复', x: -26, z: 14, cost: 2 }],
    boss: { name: '撤离区装甲变异体', spawn: { x: 0, z: -35 } },
  },
  reactor: {
    name: '地下回声设施',
    terminals: [{ id: 'reactor-west-grid', name: '西侧电网控制台', x: -23, z: 6, cost: 3 }, { id: 'reactor-east-grid', name: '东侧电网控制台', x: 23, z: 6, cost: 3 }],
    boss: { name: '回声核心守卫', spawn: { x: 0, z: -36 } },
  },
};
