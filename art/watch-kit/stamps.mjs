// South Campus supply desk · 14×14 painted area + one-pixel contour.
// Dots are air; # is ink. Short rows are aligned at the left of each stamp.
export const ink = {
  '#':'101b20',
  W:'fff5cf', P:'ead6a0', H:'c19a67', U:'795139', // paper and waxed canvas
  L:'ffdc7c', G:'eaa64d', O:'b96a37',          // brass
  R:'ef6945', X:'a73f30',                     // enamel
  Q:'e3ffed', S:'a4c4bc', V:'67918d', D:'38595c', // zinc
  T:'77e1d9', A:'379f9e', B:'36718b',         // glass
  M:'a0ae77', N:'546d51'                      // field cloth
};

// Field terminal spot colours: ember, cyber, bio and alarm enamel.
export const signalInk = { E:'ff9e2c', C:'2ee6ff', F:'34e89e', K:'d4483b' };

export const stamps = {
  // Brass catch, two leather straps, blue dormitory pass.
  bag: `
.....GHHH
....H....U
...WPPPPPGH
..WPHGHHGHHO
..PPUHHHUHHO
..PG#GGG#GHO
.DHUWUUUWUHUD
.SU#LH#HL#UHV
.VHWPPPGGHOHV
.VHPHUUUHGOHD
.DHPH..QSTOUD
..GHHHUSTAOX
..UOOOOOOOUU
...UUUUUUUU`,

  water: `
.....QQTT
.....AABB
.....WVVD
....WSQSSV
...QSSSTQSV
..QSQVVSSSTB
..QWTTTAAAAB
..STTAQAAABB
..SQAAQQAABB
..STTQQQSAAB
..STTAQQAABB
..VTTAAAABBD
..SSTTTTTABB
...BVBBBVBB`,

  food: `
...WQQQQQQS
..QSVVPPVVSS
..SPPQUUQPSV
..DVSSSSSVVD
..LRRRRRROOX
..GWPWPWPPRX
..GWPUNNPPRX
..GPPOPWWPRX
..GPWURRUPRX
..GPPXRXUPRX
..LRPPPPPROX
..GXRXXXXXXU
..QSSPPSSVVD
...VVVVVVDD`,

  // Unrolling gauze; split the inner and outer wraps in value.
  bandage: `
........WWWP
......WWPPHPH
.....WWPWWPHPH
....WHPHHHPHPH
...WHWPPPPHPHH
..WPPWPHHHPPHU
.WPHPHWWPPPHU
.WPHUPHPWHHU
.WPUUUPHHWU
.WWHPUHPPH
.HWPPPPPH
..HHWHWWP
...UHHPPWWWP
.......HHPPPH`,

  // Closed red pocket tool with a brass fob.
  knife: `
..........PP
.........P..L
........QSSLO
.......QSLRXX
......QSG#GRX
.....QSRRGRXX
....QSRRRXXU
...QSRGGRXU
..QSRRWRXU
.QSRRRXXU
.QGRRXXU
.SLORXU
.VSGXU
..VDU`,

  scrap: `
.......SSSS.D
......QVVVSDD
.....QSVDSSVD
..LH.SVDS#DVD
..GPQSSVSVDV
..OQVVVVVDV
..GSQQQDDD.HH
..LQSSV#..HXXG
..OQVD#..GGXU
..GVD#..GX#U
.QSD###LGXU
.SQSSVVOXU
..VVVVOXU
.....UUU`,

  battery: `
...QQ.....QQ
...VV.....DD
.WPPPPPPPPPPH
.PHHH#LLL#GHO
.VVV#WLL#VVVD
.VD#WLL#DDDDB
.VD#LLL###DDB
.VD#LLLLLL#DB
.VDD###LL#DDB
.VDDD#LL#DDDB
.VVV#LL#VVVVD
.QSS#G#SSSSSD
.SVVVVVVVVVVD`,

  // Bound watch ledger: spine stitching, ink seal, ribbon.
  book: `
....WPPPPPPPH
..GWPHHHHHHHO
.LG#GGGGGGGU
.GR#PPPPPPPH
.GX#PWWWWPPH
.LR#PHHHHPPH
.GX#PPPPPPPH
.GR#PPPRRXPH
.LX#PPRXRRPH
.GR#PPPXRXPH
.GX#HHHHHHHU
.LGWWWWRRWPPH
.OUHHHHRXHHUU
.......R.X`,

  coat: `
....WP..PP
...WSVDDVSH
..SMPSDVPHNN
.SMMNPVHNNNNN
.MMMN#V#NMNNN
.SMNMMQNNNMNN
.WPNMMVNNNMPH
.MNNMMQNNNMNN
.MM#MMVNNN#NN
.SN#PPVPPH#NV
.SN#NNQNNN#NV
.VD#MMVNNN#DD
...#SSVVVV#
....D...DD`,

  wrench: `
........QSS
.......QSV
......QSV...Q
......QSV..QV
......QSSQQSV
.....QSSSSSVD
....QSVDVVVD
...QSVD..DD
..QSVD
.QSVD
QSLVD
SL#GD
VGGO
.DD`,

  map: `
....W.....WP
..WWPHH.WWPPH
.WWVPHPWWSPPH
.PVSPHHMMVPPH
.WMMPHMMSNPPH
.PNMPHVVSNPPH
.PPMPHRR#VPPH
.PPPRRR#VSRRH
.PPRPH#VSRXPH
.PRPPHVVRXPPH
.WPPPHSSVRPPH
.PPPPHSSVPPPH
.PHH.HHHH.PPH
.H....HH...PH`,

  person: `
.....WHHH
....WPPOOU
...HHGGOOOX
...POUUUUXU
...WPWPPHHU
...PP#PH#HU
....PHPPHU
....RRGROX
..SRRROXXOXS
.SMM#RRX#MMNV
.SMNV#R#VMNNV
.VMNVVHVVNNND
.DNNVVHVVNNND
..DDDDDDDDDD`,

  building: `
......RRR
......GX
......P
.....PPP
....PGGGH
...POWQGOH
..PGGQVGOOH
.PPPPPPPPPPH
.QSSDPPPPDSSV
.SPVPWPHPVSPV
.SVVPPHHHPPVV
.SSPP#SV#PPVV
.WPPP#VD#PPPH
HHHHHHHHHHHHHU`,

  settings: `
.....WQQQ
..SS.WSSV.SS
.QSS.SSSV.SSV
.QSSSSSSSSSSV
...SVDDDDVS
.WSSV....VSSV
.QSVD.LL.DSSV
.QSVD.GG.DSVV
.VSSV....VSVV
...SVDDDDVS
.QSVVSSSSVSSV
.VSV.VVVV.VVV
..SV.VSSD.VV
.....VDDD`,

  medkit: `
.....QSSS
....S....V
..WWWPPPPPPS
.WRRRRRRRROOX
.LRRRWWWRRROX
.GRORWWWRRXOX
.GPWWWWWWWWOX
.GPWWWWWWWWOX
.GRORWWWRRXOX
.GRXRWWWRRXOX
.GRRRRRRRROOX
.HXSSXXXXSSXU
.HXVVXXXXVVXU
..UUUUUUUUUU`,

  services: `
..........WP
........QQ
......QS
....QS....RP
..QS..HH..OX
.WPPPPPPPPPPH
.P#DDD#LLWRLU
.HDVVVD#####U
.HV#D#V#QSS#U
.HV#D#V#VVV#U
.HV#D#V#GLG#U
.HDVVVD#GGU#U
.LGGGGGGGGGOU
..UU.....UU`,

  schedule: `
...QS....QS
...SV....SV
.GG#VGGGG#VGO
.LL#DLLLL#DGO
.LGGGGGGGGGGO
.UUUUUUUUUUUU
.WPWPWWPPWPPH
.WVDPVVPVVPPH
.WPPPPPPPPPPH
.WVDPVVPRRXPH
.WPPPPPPRXXPH
.WVDPVVPRXUPH
.PPPPPPPPPPPH
.HHHHHHHHHHHU`,

  expedition: `
......LRRX
......GRRRROX
......GXRRRRX
......G..XXX
......G
.....QPS
....QWPSV
...QWWSSVD
..QTSVTAVVD
.QTVABADQWSD
.SVABDDVSPVVD
.TAVDDVSVAVVD
.SVDDVVVDVVDD
VDDDDDDDDDDDDD`,

  compass: `
.....WPWP
.....H..H
...WPLLLLPG
..PHDDSVDDGH
.LGDVVVDRRDHG
.PDVVVDRRXVDG
.GSVVDLRXDDDG
.GDDDLWLVVSDG
.GDVQSLDVVVDH
.GDQSSDDVVDGU
.HQSSDVDDVVGU
..HGVVDSVGGU
...HGGGGGOO
.....HUUU`,

  shield: `
......WW
....WWLLPG
.WPPGQQSSPGGO
.PGDVTTAVVSGU
.PTDVVSSDVVGU
.PVTDVSSDDVGU
.PVSSWQQSSVGU
.PVVDQSSVDVGU
.HVDDQSSDDVOO
..GVVQSSDVGO
..HGVVSSVGOO
...HGGVVGOU
.....HGGU
......HU`,

  // Split zinc bus ring; a live fault jumps the gap.
  power: `
.......QQCC
...WS.QCCC
..SV.QCCCB.V
.SD..TCCB..SV
.S..QCCB....V
.V.QCCCQQQC.D
.V.QTTCCCCB.D
.D.AAAQCCB..D
.D....TCB...D
.DV..QCB...VD
..DV.QC...VD
...D.QB..VD
.....C
....Q`,

  // Canteen bowl: steam knots, two scallion leaves, brass foot.
  rations: `
.....S..Q
....Q..S
.....S..Q
..MF....V..F
..NMFWWWWWMN
..QWWWWPWWWP
.WWWPWWWWPPPH
QSSSSSSSSSSSSV
SFFFAAFAAAAAVD
.VAATQQTAAABD
..VBTFFTAABD
...VBAAABDD
....MLPPGM
....HUUUUO`,

  // Amber half-crystal in a broken ceramic collar.
  ember_core: `
......W
.....WWL...L
....WELLG
...WEEWLEO
..WEEWWLEEO
..LEWWWWLERX
.LEEGWLLEERX
.OGGEWLLEEEX
..ORGELEEEX
.SVORELEEOVS
.WPHOREEUHPVD
..SPPUOUHPVD
...SVGLGGVD
.....VDDD`,

  // Campus clock lantern. The stepped crown remains legible in silhouette.
  beacon: `
......WL
..Q...GO...Q
...T.WPPG.C
....WPGGEH
..WPLLLLLGGO
...SDWWLLDV
L..V#WLEE#V..L
.E.V#LEEO#V.E
..SPPGGGGHHV
...SVBDDBVD
...SVBTCDVD
..QSVBBBDVVD
..SPSVVVVSHD
.WPPHHHHHHHUU`,

  // Watch turret: cold lens, angular brass housing and a cast plinth.
  turret: `
...........QS
..........QCCD
......QSSVQCBV
.....QVVVVSSD
...WLLLGDVVD
..WGGGGOHHV
..SG#EE#HSV
..VGOEEOHVD
..DVVVVVDD
.....VSDD
...QSSVVVV
..QVDGEEODVD
.SVDGHUHGODVD
.QSSVVDDDVVVD`,

  // A live relay: two open induction arcs framing an enamelled post.
  relay: `
...C......C
..Q........Q
.C..T.QT.T..C
.T.C.QCCB.C.T
.T.T.QTCA.T.T
.B..T.VD.T..B
..A...VD...A
...C.QSSV.C
.....VEOD
.....QSSV
.....VEOD
....QSVVVD
...QLGEEGOV
..SVVDDDDDVV`,

  // Three folding panels with a hazard stripe and rolling feet.
  cover: `
.
.
..QSSSSSSSSS
.QSVVVVVVVVVS
QSVQCCCCCCSVSV
SVDDDDDDDDDDVD
SWLGDDLLEDLGVD
VLGDDLLEDLGDDV
VGDDLLEDLGDDLV
DVVVVVVVVVVVVD
.QSSDVVDVDSSD
..SV......SV
.QSVD....QSSD
.SVVD....SVVD`,

  // Forward guard: wide brow, armoured jaw, and one high shoulder.
  vanguard: `
.....QSSVV
....QSVVVDV
...QSSVSEOV
..SVVVDVGODV
..VDDDDDDDDV
..S#QCCCCTA#
..DSVDBBBVVD
...VDV##VDD
.QSVDDSSDDVSS
QSSVVDEEDVVVVD
SVVVDVSVDGVVDD
VDHGDQSVDOOOVD
DDVVDVVDDEVVD
..DDDDDDDDD`,

  // Amber safety helmet, smoked visor and an open maintenance spanner.
  engineer: `
....WLGG
...WLGEGO
..WLLEEOO...S
..GGWWPGO..SV
.WELPSHGEG.S.Q
.OOGGOOOUU.SSV
..S#TT#TA#QSV
..VPHU#PHQSD
...HPPPHQSD
..WEHUUQSDG
.WOGSVQSDHOG
.GOSVQSDVGLG
.OVVSGHDVDOO
..DDGODDDDD`,

  // Campus stores carrier, canvas tilt and amber cab.
  logistics: `
.
.
.QSSSSS
.SFMFMN..WPG
.SMNMMN.WGOOH
.SMNMMN.SQTSG
.SNNMNN.SCTBGH
.SMMFMM.VGGGEO
QSVVVVVVPGUULG
SVDDDVVVVDDDVS
.D###DDDD###D
.D#QS#..D#QS#
..#SV#...#SV#
...DD.....DD`,

  // Folded horn and two expanding wavefronts.
  sonic_wave: `
.......Q...C
......QS....C
.....QSV.T...C
....QSVB..C..T
.QSSVVTB..T..T
.SGGVTCB..C..C
.VEOVTCB..Q..Q
.VEOVTCB..Q..Q
.DGOVTCB..C..C
.DVVVVTB..T..T
....VSVB..C..T
.....VSV.T...C
......VD....C
.......D...C`,

  // Dispatch CRT with wired earpieces, grille and a live phosphor trace.
  mcp_ai: `
..E...QQSS
...V.S....V
....QSSSSV
...SVVVVVVD
..SSQSSSSVVV
.SVBDBBBBBVDV
QSVD#C##C#DVVS
SGVD#Q##Q#DVGH
VGVD######DVOH
.VVSBAAAABSVV
..DVVSSSSVDD
.....V..D..D
.....DDVGESD
........OO`,

  // The same circuit as power, now cold and crossed by a red switch bar.
  power_off: `
.......SVVD
.R.US.VVVD
.RK..SVVD..V
.SRK.SVD...SV
.S.RKVV.....V
.V.VRKVVVVS.D
.V.VVRKVVVD.D
.D.DDDRKVD..D
.D....VRK...D
.DV..VVDRK.VD
..DV.VV..RKD
...D.VD..VRK
.....V.....KK
....D.......X`,
  // Zhou Li · riveted hard hat and amber goggles
  hero_ironhearth: `
.....SGGVD
....SVLLVDD
...SVDGGDDDD
...DDEEEEDD#
..SQQSSSSSVD
..D#LGG#LGG#
..V#EOO#EOO#
...#HPWPPH#
....UHHHHU
...VD#UU#DV
.SSVDE##EDVVS
QSVDDVEEVDDVVS
VD#DDVGGVDD#DV
DD#DSSDDSSD#DD`,
  // Lin Xian · asymmetric fringe and headset
  hero_freeband: `
.....QTTSA
...SABBBBBB
..SA#DBSSBDD
..AD#BSQABDD
.CD#BSTAB#DDC
.TB#BAPPPH#BT
.CADS#PH#PDAC
.BB#HPWPPH#BB
...D#HPPH#AC
..AB#DUUDBA
..BDSC##CSD
.SBBDACTAADB
TA#DBBTTBBD#A
B#DBD#CC#DBD#B`,
  // Su Qin · field hood, leaf pin and respirator
  hero_verdant: `
.....QSSM
....QMMNNM.F
...SMNDDDNFF
..SMDDUHHDFN
..MNUHPWPPDN
..NDHPWPPHDS
..NDP#PP#PDN
..MDSAVVASDN
..SMDFSSFDMS
..NMMVDVDMMN
.SNNMQFFQMNNM
QMNNNSSSSNNNMS
MN#NNDFDNNN#NM
NN#MNDQDNNM#NN`,
  // Lu Yao · peaked service cap and signal scarf
  hero_lamplight: `
....SSSSSVD
..SSVVLWLVVD
.SVDDDGEGDDD
.D#GGGLLGGG#
...SSVVDDDDDD
..D#UHHPPH#
..D#P#PP#P#
..D#HPPWPH#
..DDUHPPHUD
.DD#RXXXXR#D
..SRRLGGRRX
.SVDXRROXDVSS
SVDDXRXDDDDVS
D#DDRXDDLGD#D`
};
