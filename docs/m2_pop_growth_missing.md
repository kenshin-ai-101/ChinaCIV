# M2 · 不可比县清单（2010—2020 人口增速）

共 648 个县级单元不计算增速（默认 retrocast 口径）。机器可读版本是 [`coverage.json`](../pipeline/data_products/m2/coverage.json) 的 `pop_growth.counties_without_rate`；逐县两期数字与乡镇小计见 [`county_growth.parquet`](../pipeline/data_products/m2/county_growth.parquet)。本表由该 parquet 逐行生成，口径说明见 [m2_pop_growth.md](m2_pop_growth.md)。

原因代码：`township_totals_unreconciled` 乡镇两期小计与县级数核不平；`bulletin_scope_differs` 县公报范围与种子不同；`census7_estimated` 七普为含开发区估算值；`baseline_unavailable` 来源无六普数。

## 河北（22）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 130104 | 桥西区 | 762,015 | 667,706 / 979,646 | 979,646 | `township_totals_unreconciled` |
| 130108 | 裕华区 | 628,572 | 559,374 / 1,041,205 | 1,041,205 | `township_totals_unreconciled` |
| 130125 | 行唐县 | 406,353 | 368,008 / 376,627 | 376,627 | `township_totals_unreconciled` |
| 130181 | 辛集市 | 615,919 | 575,158 / 594,628 | 594,628 | `township_totals_unreconciled` |
| 130202 | 路南区 | 343,997 | 296,362 / 430,312 | 430,312 | `township_totals_unreconciled` |
| 130208 | 丰润区 | 828,262 | 764,215 / 840,934 | 840,934 | `bulletin_scope_differs` |
| 130225 | 乐亭县 | 526,222 | 502,917 / 487,416 | 487,416 | `bulletin_scope_differs` |
| 130304 | 北戴河区 | 131,818 | 85,647 / 130,104 | 130,104 | `township_totals_unreconciled` |
| 130306 | 抚宁区 | 373,439 | 309,603 / 335,409 | 335,409 | `township_totals_unreconciled` |
| 130321 | 青龙满族自治县 | 496,726 | 418,149 / 431,138 | 431,138 | `township_totals_unreconciled` |
| 130322 | 昌黎县 | 559,697 | 508,181 / 518,523 | 518,523 | `township_totals_unreconciled` |
| 130402 | 邯山区 | 720,537 | 588,388 / 851,802 | 851,802 | `township_totals_unreconciled` |
| 130406 | 峰峰矿区 | 525,706 | 397,273 / 429,245 | 429,245 | `township_totals_unreconciled` |
| 130426 | 涉县 | 413,057 | 329,114 / 379,559 | 379,559 | `township_totals_unreconciled` |
| 130481 | 武安市 | 819,000 | 779,047 / 811,631 | 811,631 | `township_totals_unreconciled` |
| 130502 | 襄都区 | 437,755 | 410,017 / 540,533 | 540,533 | `township_totals_unreconciled` |
| 130804 | 鹰手营子矿区 | 62,454 | 32,790 / 54,730 | 54,730 | `township_totals_unreconciled` |
| 130825 | 隆化县 | 372,030 | 286,333 / 347,707 | 347,707 | `township_totals_unreconciled` |
| 130903 | 运河区 | 308,454 | 271,881 / 526,039 | 526,039 | `township_totals_unreconciled` |
| 130929 | 献县 | 579,831 | 557,484 / 568,418 | 568,418 | `township_totals_unreconciled` |
| 130982 | 任丘市 | 743,193 | 510,143 / 816,401 | 816,401 | `township_totals_unreconciled` |
| 131003 | 广阳区 | 500,396 | 415,689 / 667,765 | 667,765 | `bulletin_scope_differs` |

## 山西（21）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 140105 | 小店区 | 804,537 | 758,229 / 1,376,205 | 1,376,205 | `township_totals_unreconciled` |
| 140403 | 潞州区 | 764,841 | 651,198 / 895,280 | 895,280 | `township_totals_unreconciled` |
| 140404 | 上党区 | 340,963 | 304,536 / 319,660 | 319,660 | `township_totals_unreconciled` |
| 140703 | 太谷区 | 298,783 | 135,686 / 322,099 | 322,099 | `township_totals_unreconciled` |
| 140723 | 和顺县 | 144,178 | 72,907 / 121,617 | 121,617 | `township_totals_unreconciled` |
| 140724 | 昔阳县 | 227,896 | 107,233 / 190,861 | 190,861 | `township_totals_unreconciled` |
| 140728 | 平遥县 | 502,712 | 369,037 / 450,697 | 450,697 | `township_totals_unreconciled` |
| 140821 | 临猗县 | 572,508 | 470,418 / 482,559 | 482,559 | `township_totals_unreconciled` |
| 140823 | 闻喜县 | 404,150 | 285,637 / 355,269 | 355,269 | `township_totals_unreconciled` |
| 140824 | 稷山县 | 347,425 | 214,916 / 316,114 | 316,114 | `township_totals_unreconciled` |
| 140826 | 绛县 | 281,643 | 198,165 / 226,871 | 226,871 | `township_totals_unreconciled` |
| 140827 | 垣曲县 | 231,018 | 154,632 / 197,772 | 197,772 | `township_totals_unreconciled` |
| 140829 | 平陆县 | 258,241 | 173,912 / 205,080 | 205,080 | `township_totals_unreconciled` |
| 140830 | 芮城县 | 394,849 | 303,624 / 342,889 | 342,889 | `township_totals_unreconciled` |
| 140921 | 定襄县 | 217,468 | 162,935 / 193,997 | 193,997 | `township_totals_unreconciled` |
| 140924 | 繁峙县 | 266,800 | 190,712 / 250,409 | 250,409 | `township_totals_unreconciled` |
| 140927 | 神池县 | 106,538 | 65,976 / 75,757 | 75,757 | `township_totals_unreconciled` |
| 140929 | 岢岚县 | 84,395 | 45,964 / 69,324 | 69,324 | `township_totals_unreconciled` |
| 140930 | 河曲县 | 145,136 | 70,829 / 123,505 | 123,505 | `township_totals_unreconciled` |
| 140931 | 保德县 | 160,035 | 84,900 / 144,218 | 144,218 | `township_totals_unreconciled` |
| 140932 | 偏关县 | 112,111 | 57,130 / 73,382 | 73,382 | `township_totals_unreconciled` |

## 内蒙古（75）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 150102 | 新城区 | 567,255 | — | 699,672 | `township_totals_unreconciled` |
| 150121 | 土默特左旗 | 312,532 | 295,006 / 382,204 | 382,204 | `township_totals_unreconciled` |
| 150123 | 和林格尔县 | 169,856 | 133,685 / 162,476 | 162,476 | `township_totals_unreconciled` |
| 150124 | 清水河县 | 93,887 | 79,701 / 76,674 | 76,674 | `township_totals_unreconciled` |
| 150125 | 武川县 | 108,726 | 92,670 / 95,869 | 95,869 | `township_totals_unreconciled` |
| 150204 | 青山区 | 600,284 | 563,022 / 719,255 | 719,255 | `township_totals_unreconciled` |
| 150205 | 石拐区 | 35,803 | 29,148 / 24,745 | 24,745 | `township_totals_unreconciled` |
| 150223 | 达尔罕茂明安联合旗 | 101,486 | 101,107 / 69,563 | 69,563 | `township_totals_unreconciled` |
| 150302 | 海勃湾区 | 296,177 | 133,110 / 339,155 | 339,155 | `township_totals_unreconciled` |
| 150421 | 阿鲁科尔沁旗 | 272,205 | 150,286 / 240,360 | 240,360 | `township_totals_unreconciled` |
| 150422 | 巴林左旗 | 327,765 | 268,077 / 277,522 | 277,522 | `township_totals_unreconciled` |
| 150423 | 巴林右旗 | 175,543 | 75,158 / 155,027 | 155,027 | `township_totals_unreconciled` |
| 150424 | 林西县 | 200,619 | 111,681 / 186,663 | 186,663 | `township_totals_unreconciled` |
| 150425 | 克什克腾旗 | 211,155 | 159,521 / 186,143 | 186,143 | `township_totals_unreconciled` |
| 150426 | 翁牛特旗 | 433,298 | 240,123 / 333,970 | 333,970 | `township_totals_unreconciled` |
| 150428 | 喀喇沁旗 | 293,246 | 181,062 / 262,792 | 262,792 | `township_totals_unreconciled` |
| 150429 | 宁城县 | 546,845 | 255,936 / 484,397 | 484,397 | `township_totals_unreconciled` |
| 150430 | 敖汉旗 | 547,043 | 389,976 / 448,712 | 448,712 | `township_totals_unreconciled` |
| 150502 | 科尔沁区 | 898,895 | 819,637 / 921,808 | 921,808 | `township_totals_unreconciled` |
| 150521 | 科尔沁左翼中旗 | 514,741 | 343,898 / 399,631 | 399,631 | `township_totals_unreconciled` |
| 150522 | 科尔沁左翼后旗 | 379,237 | 301,280 / 321,438 | 321,438 | `township_totals_unreconciled` |
| 150524 | 库伦旗 | 167,020 | 108,973 / 151,133 | 151,133 | `township_totals_unreconciled` |
| 150525 | 奈曼旗 | 401,509 | 216,257 / 375,312 | 375,312 | `township_totals_unreconciled` |
| 150526 | 扎鲁特旗 | 279,371 | 207,277 / 251,806 | 251,806 | `township_totals_unreconciled` |
| 150602 | 东胜区 | 538,524 | 464,004 / 574,242 | 574,242 | `township_totals_unreconciled` |
| 150603 | 康巴什区 | 44,020 | 0 / 118,796 | 118,796 | `township_totals_unreconciled` |
| 150621 | 达拉特旗 | 322,101 | 67,454 / 328,593 | 328,593 | `township_totals_unreconciled` |
| 150622 | 准格尔旗 | 356,501 | 141,753 / 359,184 | 359,184 | `township_totals_unreconciled` |
| 150627 | 伊金霍洛旗 | 226,752 | 195,170 / 247,983 | 247,983 | `township_totals_unreconciled` |
| 150702 | 海拉尔区 | 344,934 | 253,121 / 365,012 | 365,012 | `township_totals_unreconciled` |
| 150721 | 阿荣旗 | 278,744 | 164,253 / 257,815 | 257,815 | `township_totals_unreconciled` |
| 150722 | 莫力达瓦达斡尔族自治旗 | 276,912 | 103,878 / 228,822 | 228,822 | `township_totals_unreconciled` |
| 150723 | 鄂伦春自治旗 | 223,752 | 69,153 / 174,023 | 174,023 | `township_totals_unreconciled` |
| 150724 | 鄂温克族自治旗 | 134,979 | 90,474 / 141,102 | 141,102 | `township_totals_unreconciled` |
| 150725 | 陈巴尔虎旗 | 58,244 | 55,172 / 50,556 | 50,556 | `township_totals_unreconciled` |
| 150726 | 新巴尔虎左旗 | 40,258 | 30,074 / 37,007 | 37,007 | `township_totals_unreconciled` |
| 150727 | 新巴尔虎右旗 | 35,801 | 28,757 / 38,358 | 38,358 | `township_totals_unreconciled` |
| 150782 | 牙克石市 | 352,173 | 251,462 / 256,396 | 256,396 | `township_totals_unreconciled` |
| 150783 | 扎兰屯市 | 366,323 | 290,418 / 318,933 | 318,933 | `township_totals_unreconciled` |
| 150784 | 额尔古纳市 | 76,667 | 55,726 / 68,482 | 68,482 | `township_totals_unreconciled` |
| 150802 | 临河区 | 541,721 | 505,400 / 582,206 | 582,206 | `township_totals_unreconciled` |
| 150821 | 五原县 | 260,480 | 232,905 / 224,809 | 224,809 | `township_totals_unreconciled` |
| 150822 | 磴口县 | 117,091 | 48,925 / 90,196 | 90,196 | `township_totals_unreconciled` |
| 150823 | 乌拉特前旗 | 293,269 | 249,599 / 257,826 | 257,826 | `township_totals_unreconciled` |
| 150824 | 乌拉特中旗 | 134,204 | 62,168 / 112,159 | 112,159 | `township_totals_unreconciled` |
| 150825 | 乌拉特后旗 | 65,207 | 24,839 / 53,946 | 53,946 | `township_totals_unreconciled` |
| 150826 | 杭锦后旗 | 257,943 | 241,666 / 217,573 | 217,573 | `township_totals_unreconciled` |
| 150921 | 卓资县 | 136,965 | 111,514 / 85,648 | 85,648 | `township_totals_unreconciled` |
| 150922 | 化德县 | 123,535 | 110,900 / 95,273 | 95,273 | `township_totals_unreconciled` |
| 150923 | 商都县 | 234,417 | 212,362 / 173,926 | 173,926 | `township_totals_unreconciled` |
| 150924 | 兴和县 | 220,067 | 141,681 / 167,881 | 167,881 | `township_totals_unreconciled` |
| 150925 | 凉城县 | 185,954 | 101,806 / 119,061 | 119,061 | `township_totals_unreconciled` |
| 150927 | 察哈尔右翼中旗 | 149,483 | 126,005 / 86,108 | 86,108 | `township_totals_unreconciled` |
| 150928 | 察哈尔右翼后旗 | 150,174 | 126,952 / 103,599 | 103,599 | `township_totals_unreconciled` |
| 150929 | 四子王旗 | 176,818 | 149,256 / 129,372 | 129,372 | `township_totals_unreconciled` |
| 150981 | 丰镇市 | 245,608 | 228,632 / 195,229 | 195,229 | `township_totals_unreconciled` |
| 152201 | 乌兰浩特市 | 327,081 | 266,289 / 356,035 | 356,035 | `township_totals_unreconciled` |
| 152202 | 阿尔山市 | 68,311 | 44,774 / 32,301 | 32,301 | `township_totals_unreconciled` |
| 152221 | 科尔沁右翼前旗 | 299,834 | 150,876 / 285,392 | 285,392 | `township_totals_unreconciled` |
| 152222 | 科尔沁右翼中旗 | 251,461 | 190,009 / 207,380 | 207,380 | `township_totals_unreconciled` |
| 152223 | 扎赉特旗 | 392,346 | 269,688 / 315,153 | 315,153 | `township_totals_unreconciled` |
| 152224 | 突泉县 | 274,213 | 202,310 / 220,668 | 220,668 | `township_totals_unreconciled` |
| 152502 | 锡林浩特市 | 245,886 | 235,485 / 349,953 | 349,953 | `township_totals_unreconciled` |
| 152522 | 阿巴嘎旗 | 43,574 | 40,473 / 38,589 | 38,589 | `township_totals_unreconciled` |
| 152523 | 苏尼特左旗 | 33,652 | 27,578 / 33,643 | 33,643 | `township_totals_unreconciled` |
| 152524 | 苏尼特右旗 | 71,063 | 63,042 / 62,402 | 62,402 | `township_totals_unreconciled` |
| 152525 | 东乌珠穆沁旗 | 93,962 | 78,402 / 94,076 | 94,076 | `township_totals_unreconciled` |
| 152526 | 西乌珠穆沁旗 | 87,614 | 80,656 / 99,255 | 99,255 | `township_totals_unreconciled` |
| 152528 | 镶黄旗 | 28,450 | 6,955 / 27,399 | 27,399 | `township_totals_unreconciled` |
| 152529 | 正镶白旗 | 54,443 | 21,690 / 42,950 | 42,950 | `township_totals_unreconciled` |
| 152530 | 正蓝旗 | 81,967 | 75,113 / 69,908 | 69,908 | `township_totals_unreconciled` |
| 152531 | 多伦县 | 100,893 | 77,365 / 103,736 | 103,736 | `township_totals_unreconciled` |
| 152921 | 阿拉善左旗 | 173,494 | 77,240 / 203,958 | 203,958 | `township_totals_unreconciled` |
| 152922 | 阿拉善右旗 | 25,430 | 23,210 / 22,647 | 22,647 | `township_totals_unreconciled` |
| 152923 | 额济纳旗 | 32,410 | 22,838 / 35,756 | 35,756 | `township_totals_unreconciled` |

## 辽宁（28）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 210103 | 沈河区 | 849,267 | 708,116 / 782,628 | 782,628 | `township_totals_unreconciled` |
| 210104 | 大东区 | 782,867 | 394,445 / 754,952 | 754,952 | `township_totals_unreconciled` |
| 210105 | 皇姑区 | 925,176 | 508,485 / 877,287 | 877,287 | `township_totals_unreconciled` |
| 210106 | 铁西区 | 1,086,003 | 551,032 / 1,335,935 | 1,335,935 | `township_totals_unreconciled` |
| 210113 | 沈北新区 | 417,278 | 253,146 / 619,375 | 619,375 | `township_totals_unreconciled` |
| 210115 | 辽中区 | 425,005 | 311,724 / 395,017 | 395,017 | `township_totals_unreconciled` |
| 210204 | 沙河口区 | 693,140 | 467,795 / 670,310 | 670,310 | `township_totals_unreconciled` |
| 210302 | 铁东区 | 604,900 | 358,530 / 511,574 | 511,574 | `township_totals_unreconciled` |
| 210303 | 铁西区 | 383,895 | 326,856 / 408,118 | 408,118 | `township_totals_unreconciled` |
| 210304 | 立山区 | 484,653 | 426,213 / 529,275 | 529,275 | `township_totals_unreconciled` |
| 210311 | 千山区 | 131,774 | 65,165 / 94,729 | 94,729 | `township_totals_unreconciled` |
| 210321 | 台安县 | 332,542 | 246,297 / 300,764 | 300,764 | `township_totals_unreconciled` |
| 210323 | 岫岩满族自治县 | 475,381 | 335,988 / 413,007 | 413,007 | `township_totals_unreconciled` |
| 210381 | 海城市 | 1,232,739 | 1,127,497 / 1,067,905 | 1,067,905 | `township_totals_unreconciled` |
| 210404 | 望花区 | 399,167 | 295,077 / 396,257 | 396,257 | `township_totals_unreconciled` |
| 210502 | 平山区 | 349,130 | 241,065 / 226,059 | 226,059 | `township_totals_unreconciled` |
| 210505 | 南芬区 | 82,917 | 45,437 / 55,560 | 55,560 | `township_totals_unreconciled` |
| 210702 | 古塔区 | 303,491 | 127,670 / 252,209 | 252,209 | `township_totals_unreconciled` |
| 210911 | 细河区 | 211,288 | 180,456 / 273,525 | 273,525 | `township_totals_unreconciled` |
| 211003 | 文圣区 | 140,160 | 70,240 / 160,466 | 160,466 | `township_totals_unreconciled` |
| 211005 | 弓长岭区 | 90,785 | 27,590 / 80,870 | 80,870 | `township_totals_unreconciled` |
| 211102 | 双台子区 | 208,384 | 124,465 / 214,290 | 214,290 | `township_totals_unreconciled` |
| 211103 | 兴隆台区 | 456,386 | 324,942 / 529,394 | 529,394 | `township_totals_unreconciled` |
| 211104 | 大洼区 | 442,607 | 392,036 / 422,797 | 422,797 | `township_totals_unreconciled` |
| 211122 | 盘山县 | 285,116 | 284,577 / 223,210 | 223,210 | `township_totals_unreconciled` |
| 211324 | 喀喇沁左翼蒙古族自治县 | 360,419 | 266,876 / 346,133 | 346,133 | `township_totals_unreconciled` |
| 211404 | 南票区 | 255,115 | 180,511 / 182,135 | 182,135 | `township_totals_unreconciled` |
| 211481 | 兴城市 | 546,176 | 469,910 / 490,300 | 490,300 | `township_totals_unreconciled` |

## 吉林（23）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 220102 | 南关区 | 876,959 | 552,176 / 1,224,928 | 1,224,928 | `township_totals_unreconciled` |
| 220103 | 宽城区 | 680,631 | 661,418 / 1,044,274 | 1,044,274 | `township_totals_unreconciled` |
| 220105 | 二道区 | 493,215 | 348,523 / 755,279 | 755,279 | `township_totals_unreconciled` |
| 220113 | 九台区 | 738,395 | 660,622 / 613,836 | 613,836 | `township_totals_unreconciled` |
| 220122 | 农安县 | 960,759 | 735,535 / 763,983 | 763,983 | `township_totals_unreconciled` |
| 220202 | 昌邑区 | 658,960 | 613,153 / 637,544 | 637,544 | `township_totals_unreconciled` |
| 220203 | 龙潭区 | 527,350 | 490,009 / 371,607 | 371,607 | `township_totals_unreconciled` |
| 220204 | 船营区 | 491,989 | 466,645 / 480,987 | 480,987 | `township_totals_unreconciled` |
| 220322 | 梨树县 | 782,630 | 607,608 / 537,145 | 537,145 | `township_totals_unreconciled` |
| 220323 | 伊通满族自治县 | 475,245 | 352,500 / 331,873 | 331,873 | `township_totals_unreconciled` |
| 220382 | 双辽市 | 420,720 | 358,673 / 317,758 | 317,758 | `township_totals_unreconciled` |
| 220521 | 通化县 | 247,140 | 223,152 / 175,114 | 175,114 | `township_totals_unreconciled` |
| 220523 | 辉南县 | 359,329 | 227,207 / 237,113 | 237,113 | `township_totals_unreconciled` |
| 220524 | 柳河县 | 363,836 | 251,861 / 274,414 | 274,414 | `township_totals_unreconciled` |
| 220582 | 集安市 | 232,278 | 205,924 / 169,220 | 169,220 | `township_totals_unreconciled` |
| 220702 | 宁江区 | 631,385 | 549,653 / 713,430 | 713,430 | `township_totals_unreconciled` |
| 220721 | 前郭尔罗斯蒙古族自治县 | 607,640 | 586,099 / 407,385 | 407,385 | `township_totals_unreconciled` |
| 220722 | 长岭县 | 639,205 | 638,481 / 451,620 | 451,620 | `township_totals_unreconciled` |
| 220781 | 扶余市 | 700,418 | 587,986 / 475,017 | 475,017 | `township_totals_unreconciled` |
| 220802 | 洮北区 | 517,434 | 493,102 / 474,276 | 474,276 | `township_totals_unreconciled` |
| 220822 | 通榆县 | 353,482 | 241,397 / 281,589 | 281,589 | `township_totals_unreconciled` |
| 220881 | 洮南市 | 432,122 | 415,037 / 307,215 | 307,215 | `township_totals_unreconciled` |
| 222426 | 安图县 | 225,987 | 162,246 / 168,826 | 168,826 | `township_totals_unreconciled` |

## 上海（5）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 310107 | 普陀区 | 1,288,881 | 1,058,956 / 1,239,800 | 1,239,800 | `township_totals_unreconciled` |
| 310112 | 闵行区 | 2,429,372 | 2,136,622 / 2,653,489 | 2,653,489 | `township_totals_unreconciled` |
| 310116 | 金山区 | 732,438 | 610,166 / 822,776 | 822,776 | `township_totals_unreconciled` |
| 310117 | 松江区 | 1,582,398 | 1,167,850 / 1,909,713 | 1,909,713 | `township_totals_unreconciled` |
| 310120 | 奉贤区 | 1,083,463 | 722,278 / 1,140,872 | 1,140,872 | `township_totals_unreconciled` |

## 江苏（37）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 320302 | 鼓楼区 | 526,504 | 449,325 / 746,170 | 746,170 | `township_totals_unreconciled` |
| 320305 | 贾汪区 | 430,712 | 302,790 / 453,555 | 453,555 | `township_totals_unreconciled` |
| 320312 | 铜山区 | 1,128,956 | 1,087,865 / 1,298,140 | 1,298,140 | `township_totals_unreconciled` |
| 320321 | 丰县 | 963,531 | 801,681 / 935,200 | 935,200 | `township_totals_unreconciled` |
| 320324 | 睢宁县 | 1,039,315 | 734,416 / 1,088,553 | 1,088,553 | `township_totals_unreconciled` |
| 320381 | 新沂市 | 920,628 | 903,723 / 969,922 | 969,922 | `township_totals_unreconciled` |
| 320382 | 邳州市 | 1,458,038 | 1,456,581 / 1,462,563 | 1,462,563 | `township_totals_unreconciled` |
| 320411 | 新北区 | 661,072 | 520,114 / 883,125 | 883,125 | `township_totals_unreconciled` |
| 320413 | 金坛区 | 551,991 | 258,337 / 585,081 | 585,081 | `township_totals_unreconciled` |
| 320481 | 溧阳市 | 749,522 | 389,207 / 785,092 | 785,092 | `township_totals_unreconciled` |
| 320507 | 相城区 | 692,947 | 629,760 / 891,055 | 891,055 | `township_totals_unreconciled` |
| 320508 | 姑苏区 | 1,649,943 | 1,196,019 / 2,058,010 | 2,058,010 | `township_totals_unreconciled` |
| 320581 | 常熟市 | 1,510,453 | 866,082 / 1,677,050 | 1,677,050 | `township_totals_unreconciled` |
| 320582 | 张家港市 | 1,246,762 | 1,227,028 / 1,432,044 | 1,432,044 | `township_totals_unreconciled` |
| 320602 | 崇川区 | 1,135,375 | 1,134,055 / 1,516,013 | 1,516,013 | `township_totals_unreconciled` |
| 320623 | 如东县 | 995,983 | 773,071 / 880,006 | 880,006 | `township_totals_unreconciled` |
| 320681 | 启东市 | 972,525 | 900,199 / 967,313 | 967,313 | `township_totals_unreconciled` |
| 320703 | 连云区 | 270,918 | 169,622 / 292,762 | 292,762 | `township_totals_unreconciled` |
| 320803 | 淮安区 | 988,038 | 742,329 / 815,417 | 815,417 | `township_totals_unreconciled` |
| 320812 | 清江浦区 | 857,621 | 808,700 / 972,790 | 972,790 | `township_totals_unreconciled` |
| 320830 | 盱眙县 | 658,759 | 542,822 / 607,211 | 607,211 | `township_totals_unreconciled` |
| 320831 | 金湖县 | 321,251 | 271,852 / 289,456 | 289,456 | `township_totals_unreconciled` |
| 320903 | 盐都区 | 711,322 | 580,957 / 832,584 | 832,584 | `township_totals_unreconciled` |
| 320904 | 大丰区 | 706,662 | 472,887 / 645,603 | 645,603 | `township_totals_unreconciled` |
| 320922 | 滨海县 | 957,215 | 595,997 / 820,084 | 820,084 | `township_totals_unreconciled` |
| 320924 | 射阳县 | 897,073 | 890,496 / 759,403 | 759,403 | `township_totals_unreconciled` |
| 320925 | 建湖县 | 741,764 | 476,690 / 609,346 | 609,346 | `township_totals_unreconciled` |
| 320981 | 东台市 | 990,306 | 727,433 / 888,410 | 888,410 | `township_totals_unreconciled` |
| 321111 | 润州区 | 296,539 | 285,590 / 299,956 | 299,956 | `township_totals_unreconciled` |
| 321112 | 丹徒区 | 302,345 | 257,872 / 347,264 | 347,264 | `township_totals_unreconciled` |
| 321183 | 句容市 | 617,706 | 393,926 / 639,266 | 639,266 | `township_totals_unreconciled` |
| 321204 | 姜堰区 | 690,925 | 487,216 / 668,408 | 668,408 | `township_totals_unreconciled` |
| 321281 | 兴化市 | 1,253,548 | 1,175,022 / 1,128,204 | 1,128,204 | `township_totals_unreconciled` |
| 321311 | 宿豫区 | 560,724 | 442,926 / 588,520 | 588,520 | `township_totals_unreconciled` |
| 321322 | 沭阳县 | 1,541,083 | 1,131,300 / 1,674,978 | 1,674,978 | `township_totals_unreconciled` |
| 321323 | 泗阳县 | 831,112 | 802,376 / 829,562 | 829,562 | `township_totals_unreconciled` |
| 321324 | 泗洪县 | 909,298 | 647,889 / 858,740 | 858,740 | `township_totals_unreconciled` |

## 浙江（25）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 330109 | 萧山区 | 1,345,135 | 1,286,485 / 2,011,699 | 2,011,699 | `township_totals_unreconciled` |
| 330112 | 临安区 | 566,665 | 389,756 / 634,555 | 634,555 | `township_totals_unreconciled` |
| 330122 | 桐庐县 | 406,450 | 244,913 / 453,106 | 453,106 | `township_totals_unreconciled` |
| 330206 | 北仑区 | 612,267 | 575,616 / 829,448 | 829,448 | `township_totals_unreconciled` |
| 330212 | 鄞州区 | 1,218,419 | 1,085,648 / 1,588,187 | 1,588,187 | `township_totals_unreconciled` |
| 330213 | 奉化区 | 491,697 | 433,117 / 577,505 | 577,505 | `township_totals_unreconciled` |
| 330302 | 鹿城区 | 1,293,266 | 336,377 / 1,167,165 | 1,167,165 | `township_totals_unreconciled` |
| 330324 | 永嘉县 | 789,154 | 360,863 / 869,624 | 869,624 | `township_totals_unreconciled` |
| 330329 | 泰顺县 | 233,443 | 191,460 / 265,980 | 265,980 | `township_totals_unreconciled` |
| 330381 | 瑞安市 | 1,424,667 | 1,293,891 / 1,520,386 | 1,520,386 | `township_totals_unreconciled` |
| 330382 | 乐清市 | 1,389,332 | 1,150,061 / 1,452,707 | 1,452,707 | `township_totals_unreconciled` |
| 330502 | 吴兴区 | 757,165 | 662,744 / 1,015,937 | 1,015,937 | `township_totals_unreconciled` |
| 330521 | 德清县 | 491,789 | 254,637 / 548,568 | 548,568 | `township_totals_unreconciled` |
| 330522 | 长兴县 | 641,982 | 388,539 / 673,776 | 673,776 | `township_totals_unreconciled` |
| 330523 | 安吉县 | 466,552 | 262,192 / 586,409 | 586,409 | `township_totals_unreconciled` |
| 330602 | 越城区 | 1,005,750 | 556,061 / 1,073,840 | 1,073,840 | `township_totals_unreconciled` |
| 330782 | 义乌市 | 1,234,015 | 1,025,031 / 1,859,390 | 1,859,390 | `township_totals_unreconciled` |
| 330802 | 柯城区 | 464,527 | 402,849 / 528,847 | 528,847 | `township_totals_unreconciled` |
| 330822 | 常山县 | 241,368 | 156,593 / 259,966 | 259,966 | `township_totals_unreconciled` |
| 330902 | 定海区 | 464,184 | 349,549 / 500,030 | 500,030 | `township_totals_unreconciled` |
| 331122 | 缙云县 | 358,917 | 244,473 / 405,318 | 405,318 | `township_totals_unreconciled` |
| 331124 | 松阳县 | 185,051 | 110,411 / 204,880 | 204,880 | `township_totals_unreconciled` |
| 331125 | 云和县 | 111,591 | 29,047 / 129,216 | 129,216 | `township_totals_unreconciled` |
| 331126 | 庆元县 | 141,541 | 66,815 / 142,551 | 142,551 | `township_totals_unreconciled` |
| 331127 | 景宁畲族自治县 | 107,106 | 48,433 / 111,011 | 111,011 | `township_totals_unreconciled` |

## 安徽（19）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 340102 | 瑶海区 | 902,830 | 861,022 / 1,328,507 | 1,328,507 | `township_totals_unreconciled` |
| 340103 | 庐阳区 | 609,239 | 305,218 / 697,293 | 697,293 | `township_totals_unreconciled` |
| 340104 | 蜀山区 | 1,136,186 | 1,017,463 / 1,874,930 | 1,874,930 | `township_totals_unreconciled` |
| 340111 | 包河区 | 817,686 | 607,433 / 1,217,469 | 1,217,469 | `township_totals_unreconciled` |
| 340124 | 庐江县 | 973,850 | 972,761 / 888,238 | 888,238 | `township_totals_unreconciled` |
| 340209 | 弋江区 | 453,892 | 382,916 / 607,173 | 607,173 | `township_totals_unreconciled` |
| 340603 | 相山区 | 467,358 | 384,370 / 548,934 | 548,934 | `township_totals_unreconciled` |
| 340705 | 铜官区 | 402,062 | 0 / 450,949 | 450,949 | `township_totals_unreconciled` |
| 340706 | 义安区 | 249,595 | 247,750 / 227,493 | 227,493 | `township_totals_unreconciled` |
| 340826 | 宿松县 | 571,025 | 566,619 / 612,586 | 612,586 | `township_totals_unreconciled` |
| 341102 | 琅琊区 | 310,427 | 193,438 / 410,290 | 410,290 | `township_totals_unreconciled` |
| 341103 | 南谯区 | 251,894 | 189,251 / 372,381 | 372,381 | `township_totals_unreconciled` |
| 341181 | 天长市 | 602,840 | 449,503 / 603,780 | 603,780 | `township_totals_unreconciled` |
| 341221 | 临泉县 | 1,543,218 | 1,337,987 / 1,658,442 | 1,658,442 | `township_totals_unreconciled` |
| 341302 | 埇桥区 | 1,647,642 | 1,484,046 / 1,766,285 | 1,766,285 | `township_totals_unreconciled` |
| 341522 | 霍邱县 | 1,168,366 | 1,069,403 / 944,985 | 944,985 | `township_totals_unreconciled` |
| 341621 | 涡阳县 | 1,212,054 | 1,140,710 / 1,170,719 | 1,170,719 | `township_totals_unreconciled` |
| 341702 | 贵池区 | 595,268 | 557,553 / 615,274 | 615,274 | `township_totals_unreconciled` |
| 341821 | 郎溪县 | 320,627 | 279,717 / 311,513 | 311,513 | `township_totals_unreconciled` |

## 福建（6）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 350205 | 海沧区 | 288,739 | 140,613 / 582,519 | 582,519 | `township_totals_unreconciled` |
| 350603 | 龙文区 | 167,463 | 77,563 / 301,883 | 301,883 | `township_totals_unreconciled` |
| 350629 | 华安县 | 159,152 | 129,948 / 134,276 | 134,276 | `township_totals_unreconciled` |
| 350722 | 浦城县 | 304,583 | 249,783 / 297,719 | 297,719 | `township_totals_unreconciled` |
| 350921 | 霞浦县 | 461,176 | 427,889 / 475,936 | 475,936 | `township_totals_unreconciled` |
| 350981 | 福安市 | 563,640 | 494,505 / 609,779 | 609,779 | `township_totals_unreconciled` |

## 江西（17）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 360111 | 青山湖区 | 875,557 | 671,320 / 1,307,366 | 1,307,366 | `township_totals_unreconciled` |
| 360113 | 红谷滩区 | 254,373 | 177,952 / 555,755 | 555,755 | `township_totals_unreconciled` |
| 360403 | 浔阳区 | 402,758 | 353,803 / 433,122 | 433,122 | `township_totals_unreconciled` |
| 360423 | 武宁县 | 360,269 | 274,807 / 322,161 | 322,161 | `township_totals_unreconciled` |
| 360482 | 共青城市 | 118,986 | 110,911 / 194,689 | 194,689 | `township_totals_unreconciled` |
| 360521 | 分宜县 | 299,386 | 174,396 / 274,549 | 274,549 | `township_totals_unreconciled` |
| 360681 | 贵溪市 | 558,451 | 525,779 / 540,572 | 540,572 | `township_totals_unreconciled` |
| 360735 | 石城县 | 278,246 | 238,216 / 283,182 | 283,182 | `township_totals_unreconciled` |
| 360802 | 吉州区 | 338,523 | 338,019 / 402,669 | 402,669 | `township_totals_unreconciled` |
| 360821 | 吉安县 | 464,295 | 448,589 / 469,513 | 469,513 | `township_totals_unreconciled` |
| 360881 | 井冈山市 | 169,082 | 152,311 / 155,976 | 155,976 | `township_totals_unreconciled` |
| 360981 | 丰城市 | 1,336,392 | 1,276,945 / 1,065,641 | 1,065,641 | `township_totals_unreconciled` |
| 361003 | 东乡区 | 438,319 | 304,202 / 383,846 | 383,846 | `township_totals_unreconciled` |
| 361124 | 铅山县 | 426,998 | 373,357 / 386,200 | 386,200 | `township_totals_unreconciled` |
| 361126 | 弋阳县 | 353,379 | 282,838 / 338,817 | 338,817 | `township_totals_unreconciled` |
| 361128 | 鄱阳县 | 1,296,757 | 1,075,195 / 1,184,097 | 1,184,097 | `township_totals_unreconciled` |
| 361181 | 德兴市 | 293,201 | 155,147 / 293,596 | 293,596 | `township_totals_unreconciled` |

## 山东（24）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 370104 | 槐荫区 | 476,811 | 392,676 / 675,048 | 675,048 | `township_totals_unreconciled` |
| 370114 | 章丘区 | 1,064,210 | 901,880 / 1,075,784 | 1,075,784 | `township_totals_unreconciled` |
| 370117 | 钢城区 | 308,994 | 249,025 / 286,966 | 286,966 | `township_totals_unreconciled` |
| 370203 | 市北区 | 1,020,715 | 791,884 / 1,096,879 | 1,096,879 | `township_totals_unreconciled` |
| 370211 | 黄岛区 | 1,392,554 | 1,022,258 / 1,903,595 | 1,903,595 | `township_totals_unreconciled` |
| 370212 | 崂山区 | 379,469 | 139,243 / 502,370 | 502,370 | `township_totals_unreconciled` |
| 370213 | 李沧区 | 512,389 | 328,904 / 737,281 | 737,281 | `township_totals_unreconciled` |
| 370215 | 即墨区 | 1,177,201 | 748,317 / 1,336,077 | 1,336,077 | `township_totals_unreconciled` |
| 370406 | 山亭区 | 464,804 | 269,596 / 406,722 | 406,722 | `township_totals_unreconciled` |
| 370611 | 福山区 | 673,332 | 600,468 / 869,005 | 869,005 | `township_totals_unreconciled` |
| 370681 | 龙口市 | 688,255 | 622,883 / 729,880 | 729,880 | `township_totals_unreconciled` |
| 370683 | 莱州市 | 883,896 | 813,508 / 824,708 | 824,708 | `township_totals_unreconciled` |
| 370687 | 海阳市 | 638,729 | 466,753 / 582,711 | 582,711 | `township_totals_unreconciled` |
| 370702 | 潍城区 | 415,118 | 344,300 / 521,368 | 521,368 | `township_totals_unreconciled` |
| 370705 | 奎文区 | 692,643 | 578,336 / 976,466 | 976,466 | `township_totals_unreconciled` |
| 370781 | 青州市 | 940,355 | 788,933 / 960,882 | 960,882 | `township_totals_unreconciled` |
| 370782 | 诸城市 | 1,086,222 | 951,332 / 1,078,178 | 1,078,178 | `township_totals_unreconciled` |
| 370783 | 寿光市 | 1,139,454 | 1,019,064 / 1,163,364 | 1,163,364 | `township_totals_unreconciled` |
| 370811 | 任城区 | 1,241,012 | 1,219,910 / 1,492,407 | 1,492,407 | `township_totals_unreconciled` |
| 370829 | 嘉祥县 | 818,188 | 727,708 / 820,036 | 820,036 | `township_totals_unreconciled` |
| 370982 | 新泰市 | 1,315,942 | 1,085,025 / 1,338,254 | 1,338,254 | `township_totals_unreconciled` |
| 371122 | 莒县 | 946,847 | 910,806 / 973,252 | 973,252 | `township_totals_unreconciled` |
| 371428 | 武城县 | 376,063 | 249,948 / 353,721 | 353,721 | `township_totals_unreconciled` |
| 371482 | 禹城市 | 490,031 | 338,590 / 488,014 | 488,014 | `township_totals_unreconciled` |

## 河南（5）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 410104 | 管城回族区 | 645,932 | — | 1,181,917 | `census7_estimated` |
| 410122 | 中牟县 | 727,440 | — | 1,414,900 | `census7_estimated` |
| 410184 | 新郑市 | 758,128 | — | 1,464,897 | `census7_estimated` |
| 410403 | 卫东区 | 302,603 | — | 336,102 | `census7_estimated` |
| 410422 | 叶县 | 777,203 | — | 735,503 | `census7_estimated` |

## 湖北（23）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 420104 | 硚口区 | 829,665 | 743,038 / 666,661 | 666,661 | `township_totals_unreconciled` |
| 420111 | 洪山区 | 1,390,243 | 626,761 / 2,554,403 | 2,554,403 | `township_totals_unreconciled` |
| 420114 | 蔡甸区 | 618,994 | 390,093 / 930,818 | 930,818 | `township_totals_unreconciled` |
| 420115 | 江夏区 | 790,117 | 752,280 / 1,308,469 | 1,308,469 | `township_totals_unreconciled` |
| 420203 | 西塞山区 | 233,708 | 47,559 / 197,217 | 197,217 | `township_totals_unreconciled` |
| 420222 | 阳新县 | 827,631 | 816,236 / 901,971 | 901,971 | `township_totals_unreconciled` |
| 420281 | 大冶市 | 909,724 | 740,174 / 871,214 | 871,214 | `township_totals_unreconciled` |
| 420502 | 西陵区 | 508,591 | 423,230 / 506,520 | 506,520 | `township_totals_unreconciled` |
| 420506 | 夷陵区 | 523,669 | 494,058 / 534,408 | 534,408 | `township_totals_unreconciled` |
| 420602 | 襄城区 | 473,202 | 273,331 / 475,611 | 475,611 | `township_totals_unreconciled` |
| 420607 | 襄州区 | 904,957 | 748,326 / 923,235 | 923,235 | `township_totals_unreconciled` |
| 420684 | 宜城市 | 512,530 | 378,653 / 469,417 | 469,417 | `township_totals_unreconciled` |
| 420702 | 梁子湖区 | 142,608 | 121,748 / 126,822 | 126,822 | `township_totals_unreconciled` |
| 420882 | 京山市 | 636,776 | 448,588 / 544,843 | 544,843 | `township_totals_unreconciled` |
| 420922 | 大悟县 | 614,902 | 578,148 / 486,153 | 486,153 | `township_totals_unreconciled` |
| 421024 | 江陵县 | 331,344 | 281,286 / 300,409 | 300,409 | `township_totals_unreconciled` |
| 421087 | 松滋市 | 765,911 | 765,911 / 847,021 | 654,762 | `township_totals_unreconciled` |
| 421122 | 红安县 | 602,148 | 539,364 / 510,189 | 510,189 | `township_totals_unreconciled` |
| 421126 | 蕲春县 | 727,805 | 722,951 / 792,101 | 792,101 | `township_totals_unreconciled` |
| 422823 | 巴东县 | 420,840 | 384,363 / 395,376 | 395,376 | `township_totals_unreconciled` |
| 422828 | 鹤峰县 | 199,892 | 198,879 / 174,650 | 174,650 | `township_totals_unreconciled` |
| 429004 | 仙桃市 | 1,175,085 | 1,174,058 / 1,268,715 | 1,268,715 | `township_totals_unreconciled` |
| 429005 | 潜江市 | 946,277 | 894,666 / 886,547 | 886,547 | `township_totals_unreconciled` |

## 广东（21）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 440111 | 白云区 | 2,223,150 | 1,653,247 / 3,742,991 | 3,742,991 | `township_totals_unreconciled` |
| 440112 | 黄埔区 | 831,586 | 738,321 / 1,264,447 | 1,264,447 | `township_totals_unreconciled` |
| 440114 | 花都区 | 945,005 | 543,174 / 1,642,360 | 1,642,360 | `township_totals_unreconciled` |
| 440115 | 南沙区 | 605,217 | 560,326 / 846,584 | 846,584 | `township_totals_unreconciled` |
| 440118 | 增城区 | 1,037,109 | 454,045 / 1,466,331 | 1,466,331 | `township_totals_unreconciled` |
| 440204 | 浈江区 | 393,521 | 392,610 / 364,319 | 364,319 | `township_totals_unreconciled` |
| 440224 | 仁化县 | 200,354 | 154,192 / 186,009 | 186,009 | `township_totals_unreconciled` |
| 440306 | 宝安区 | 2,638,917 | 658,195 / 4,476,554 | 4,476,554 | `township_totals_unreconciled` |
| 440307 | 龙岗区 | 2,010,981 | 1,129,436 / 4,135,273 | 4,135,273 | `township_totals_unreconciled` |
| 440309 | 龙华区 | 1,379,460 | 926,862 / 2,528,872 | 2,528,872 | `township_totals_unreconciled` |
| 440310 | 坪山区 | 309,479 | 0 / 551,333 | 551,333 | `township_totals_unreconciled` |
| 440311 | 光明区 | 480,907 | 66,549 / 1,095,289 | 1,095,289 | `township_totals_unreconciled` |
| 440402 | 香洲区 | 892,685 | 707,947 / 1,384,317 | 1,384,317 | `township_totals_unreconciled` |
| 440507 | 龙湖区 | 536,356 | 384,265 / 630,749 | 630,749 | `township_totals_unreconciled` |
| 440881 | 廉江市 | 1,443,099 | 1,367,951 / 1,363,470 | 1,363,470 | `township_totals_unreconciled` |
| 440904 | 电白区 | 1,495,101 | 1,349,069 / 1,503,737 | 1,503,737 | `township_totals_unreconciled` |
| 441202 | 端州区 | 479,342 | 151,787 / 602,402 | 602,402 | `township_totals_unreconciled` |
| 441602 | 源城区 | 463,907 | 408,068 / 703,607 | 703,607 | `township_totals_unreconciled` |
| 441781 | 阳春市 | 849,504 | 605,977 / 875,896 | 875,896 | `township_totals_unreconciled` |
| 442000 | 中山市 | 3,121,275 | — | 4,418,060 | `township_totals_unreconciled` |
| 445202 | 榕城区 | 952,022 | 951,727 / 931,868 | 931,868 | `township_totals_unreconciled` |

## 广西（16）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 450102 | 兴宁区 | 398,789 | 250,094 / 615,485 | 615,485 | `township_totals_unreconciled` |
| 450105 | 江南区 | 567,999 | 567,990 / 989,823 | 989,823 | `township_totals_unreconciled` |
| 450107 | 西乡塘区 | 1,153,305 | 1,151,723 / 1,643,819 | 1,643,819 | `township_totals_unreconciled` |
| 450108 | 良庆区 | 344,768 | 344,759 / 587,618 | 587,618 | `township_totals_unreconciled` |
| 450110 | 武鸣区 | 544,478 | 547,218 / 683,826 | 683,826 | `township_totals_unreconciled` |
| 450204 | 柳南区 | 544,941 | 536,479 / 617,925 | 617,925 | `township_totals_unreconciled` |
| 450205 | 柳北区 | 421,855 | 313,502 / 484,765 | 484,765 | `township_totals_unreconciled` |
| 450323 | 灵川县 | 350,832 | 320,980 / 422,776 | 422,776 | `township_totals_unreconciled` |
| 450405 | 长洲区 | 185,574 | 147,031 / 299,344 | 299,344 | `township_totals_unreconciled` |
| 450422 | 藤县 | 835,470 | 790,408 / 795,612 | 795,612 | `township_totals_unreconciled` |
| 450603 | 防城区 | 362,888 | 241,809 / 390,961 | 390,961 | `township_totals_unreconciled` |
| 450702 | 钦南区 | 617,047 | 532,180 / 679,692 | 679,692 | `township_totals_unreconciled` |
| 450721 | 灵山县 | 1,152,674 | 997,070 / 1,218,140 | 1,218,140 | `township_totals_unreconciled` |
| 450722 | 浦北县 | 728,619 | 609,967 / 683,964 | 683,964 | `township_totals_unreconciled` |
| 451102 | 八步区 | 613,461 | 491,216 / 655,994 | 655,994 | `township_totals_unreconciled` |
| 451402 | 江州区 | 316,738 | 220,326 / 435,438 | 435,438 | `township_totals_unreconciled` |

## 海南（18）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 460107 | 琼山区 | 479,958 | 239,918 / 655,553 | 655,553 | `township_totals_unreconciled` |
| 460202 | 海棠区 | 68,878 | — | 113,481 | `township_totals_unreconciled` |
| 460203 | 吉阳区 | 257,469 | — | 447,322 | `township_totals_unreconciled` |
| 460204 | 天涯区 | 269,546 | — | 353,698 | `township_totals_unreconciled` |
| 460205 | 崖州区 | 89,515 | — | 116,895 | `township_totals_unreconciled` |
| 460301 | 西沙区 | 444 | — | 1,694 | `township_totals_unreconciled` |
| 460302 | 南沙区 | — | — | 639 | `baseline_unavailable` |
| 469002 | 琼海市 | 483,217 | 435,374 / 528,238 | 528,238 | `township_totals_unreconciled` |
| 469005 | 文昌市 | 537,426 | 528,923 / 560,894 | 560,894 | `township_totals_unreconciled` |
| 469006 | 万宁市 | 545,597 | 497,472 / 545,992 | 545,992 | `township_totals_unreconciled` |
| 469007 | 东方市 | 408,309 | 344,057 / 444,458 | 444,458 | `township_totals_unreconciled` |
| 469022 | 屯昌县 | 256,931 | 150,049 / 255,335 | 255,335 | `township_totals_unreconciled` |
| 469023 | 澄迈县 | 467,161 | 362,897 / 497,953 | 497,953 | `township_totals_unreconciled` |
| 469024 | 临高县 | 427,873 | 383,372 / 420,594 | 420,594 | `township_totals_unreconciled` |
| 469025 | 白沙黎族自治县 | 167,918 | 79,015 / 164,699 | 164,699 | `township_totals_unreconciled` |
| 469027 | 乐东黎族自治县 | 458,875 | 419,243 / 464,435 | 464,435 | `township_totals_unreconciled` |
| 469029 | 保亭黎族苗族自治县 | 146,684 | 104,195 / 156,108 | 156,108 | `township_totals_unreconciled` |
| 469030 | 琼中黎族苗族自治县 | 174,076 | 95,776 / 179,586 | 179,586 | `township_totals_unreconciled` |

## 重庆（17）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 500102 | 涪陵区 | 1,066,714 | 978,590 / 1,115,016 | 1,115,016 | `township_totals_unreconciled` |
| 500103 | 渝中区 | 630,090 | 561,394 / 588,717 | 588,717 | `township_totals_unreconciled` |
| 500107 | 九龙坡区 | 1,084,419 | 940,491 / 1,526,821 | 1,526,821 | `township_totals_unreconciled` |
| 500112 | 渝北区 | 1,345,410 | 1,029,875 / 2,191,493 | 2,191,493 | `township_totals_unreconciled` |
| 500113 | 巴南区 | 918,692 | 747,329 / 1,178,856 | 1,178,856 | `township_totals_unreconciled` |
| 500115 | 长寿区 | 770,009 | 542,545 / 692,960 | 692,960 | `township_totals_unreconciled` |
| 500116 | 江津区 | 1,233,149 | 867,770 / 1,359,611 | 1,359,611 | `township_totals_unreconciled` |
| 500120 | 璧山区 | 586,034 | 302,750 / 756,022 | 756,022 | `township_totals_unreconciled` |
| 500156 | 武隆区 | 351,038 | 272,813 / 356,748 | 356,748 | `township_totals_unreconciled` |
| 500231 | 垫江县 | 704,458 | 515,478 / 650,694 | 650,694 | `township_totals_unreconciled` |
| 500236 | 奉节县 | 834,259 | 634,318 / 744,836 | 744,836 | `township_totals_unreconciled` |
| 500237 | 巫山县 | 495,072 | 377,199 / 462,462 | 462,462 | `township_totals_unreconciled` |
| 500238 | 巫溪县 | 414,073 | 324,993 / 388,685 | 388,685 | `township_totals_unreconciled` |
| 500240 | 石柱土家族自治县 | 415,050 | 296,453 / 389,001 | 389,001 | `township_totals_unreconciled` |
| 500241 | 秀山土家族苗族自治县 | 501,590 | 396,587 / 496,194 | 496,194 | `township_totals_unreconciled` |
| 500242 | 酉阳土家族苗族自治县 | 578,058 | 484,130 / 607,338 | 607,338 | `township_totals_unreconciled` |
| 500243 | 彭水苗族土家族自治县 | 545,094 | 530,698 / 530,599 | 530,599 | `township_totals_unreconciled` |

## 四川（60）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 510105 | 青羊区 | 828,140 | 765,469 / 955,954 | 955,954 | `township_totals_unreconciled` |
| 510108 | 成华区 | 938,785 | 774,306 / 1,381,894 | 1,381,894 | `township_totals_unreconciled` |
| 510114 | 新都区 | 775,703 | 503,348 / 1,558,466 | 1,558,466 | `township_totals_unreconciled` |
| 510116 | 双流区 | 1,279,930 | 1,227,705 / 2,659,829 | 2,659,829 | `township_totals_unreconciled` |
| 510117 | 郫都区 | 896,162 | 756,047 / 1,672,025 | 1,672,025 | `township_totals_unreconciled` |
| 510181 | 都江堰市 | 657,996 | 452,090 / 710,056 | 710,056 | `township_totals_unreconciled` |
| 510183 | 邛崃市 | 612,753 | 394,918 / 602,973 | 602,973 | `township_totals_unreconciled` |
| 510185 | 简阳市 | 1,071,214 | 936,048 / 1,117,265 | 1,117,265 | `township_totals_unreconciled` |
| 510321 | 荣县 | 590,640 | 428,002 / 469,488 | 469,488 | `township_totals_unreconciled` |
| 510322 | 富顺县 | 826,195 | 660,006 / 722,073 | 722,073 | `township_totals_unreconciled` |
| 510402 | 东区 | 364,326 | 233,697 / 411,427 | 411,427 | `township_totals_unreconciled` |
| 510503 | 纳溪区 | 451,401 | 389,573 / 354,846 | 354,846 | `township_totals_unreconciled` |
| 510521 | 泸县 | 840,336 | 708,409 / 764,362 | 764,362 | `township_totals_unreconciled` |
| 510522 | 合江县 | 709,476 | 657,550 / 688,731 | 688,731 | `township_totals_unreconciled` |
| 510525 | 古蔺县 | 713,083 | 578,344 / 651,958 | 651,958 | `township_totals_unreconciled` |
| 510723 | 盐亭县 | 417,221 | 340,693 / 370,739 | 370,739 | `township_totals_unreconciled` |
| 510802 | 利州区 | 516,424 | 501,867 / 621,978 | 621,978 | `township_totals_unreconciled` |
| 510824 | 苍溪县 | 559,180 | 559,167 / 512,617 | 512,617 | `township_totals_unreconciled` |
| 510903 | 船山区 | 656,760 | 597,094 / 832,863 | 832,863 | `township_totals_unreconciled` |
| 510904 | 安居区 | 639,125 | 541,014 / 431,310 | 431,310 | `township_totals_unreconciled` |
| 510921 | 蓬溪县 | 553,239 | 454,421 / 430,344 | 430,344 | `township_totals_unreconciled` |
| 510923 | 大英县 | 478,964 | 325,142 / 387,299 | 387,299 | `township_totals_unreconciled` |
| 510981 | 射洪市 | 924,531 | 664,464 / 732,380 | 732,380 | `township_totals_unreconciled` |
| 511102 | 市中区 | 662,814 | 597,270 / 814,597 | 814,597 | `township_totals_unreconciled` |
| 511111 | 沙湾区 | 187,180 | 106,631 / 144,931 | 144,931 | `township_totals_unreconciled` |
| 511126 | 夹江县 | 338,346 | 242,764 / 305,441 | 305,441 | `township_totals_unreconciled` |
| 511129 | 沐川县 | 216,737 | 214,345 / 192,313 | 192,313 | `township_totals_unreconciled` |
| 511302 | 顺庆区 | 701,927 | 645,547 / 834,294 | 834,294 | `township_totals_unreconciled` |
| 511304 | 嘉陵区 | 607,635 | 578,761 / 531,825 | 531,825 | `township_totals_unreconciled` |
| 511321 | 南部县 | 923,421 | 722,049 / 817,235 | 817,235 | `township_totals_unreconciled` |
| 511322 | 营山县 | 749,734 | 595,323 / 620,480 | 620,480 | `township_totals_unreconciled` |
| 511323 | 蓬安县 | 567,373 | 467,029 / 461,485 | 461,485 | `township_totals_unreconciled` |
| 511325 | 西充县 | 513,746 | 396,493 / 420,023 | 420,023 | `township_totals_unreconciled` |
| 511421 | 仁寿县 | 1,233,074 | 1,168,139 / 1,110,017 | 1,110,017 | `township_totals_unreconciled` |
| 511423 | 洪雅县 | 300,217 | 280,769 / 295,744 | 295,744 | `township_totals_unreconciled` |
| 511425 | 青神县 | 167,559 | 65,856 / 167,990 | 167,990 | `township_totals_unreconciled` |
| 511503 | 南溪区 | 325,530 | 284,918 / 332,796 | 332,796 | `township_totals_unreconciled` |
| 511603 | 前锋区 | 230,035 | 182,446 / 232,255 | 232,255 | `township_totals_unreconciled` |
| 511702 | 通川区 | 591,209 | 540,139 / 905,678 | 905,678 | `township_totals_unreconciled` |
| 511703 | 达川区 | 998,226 | 786,665 / 945,191 | 945,191 | `township_totals_unreconciled` |
| 511722 | 宣汉县 | 1,006,826 | 741,818 / 954,090 | 954,090 | `township_totals_unreconciled` |
| 511723 | 开江县 | 430,877 | 284,631 / 414,310 | 414,310 | `township_totals_unreconciled` |
| 511724 | 大竹县 | 876,884 | 696,335 / 841,960 | 841,960 | `township_totals_unreconciled` |
| 511725 | 渠县 | 1,156,481 | 1,110,946 / 917,508 | 917,508 | `township_totals_unreconciled` |
| 511781 | 万源市 | 407,594 | 260,678 / 406,685 | 406,685 | `township_totals_unreconciled` |
| 511902 | 巴州区 | 699,860 | 559,361 / 719,038 | 719,038 | `township_totals_unreconciled` |
| 511903 | 恩阳区 | 426,307 | 331,070 / 345,728 | 345,728 | `township_totals_unreconciled` |
| 511921 | 通江县 | 687,369 | 490,092 / 521,875 | 521,875 | `township_totals_unreconciled` |
| 511922 | 南江县 | 606,992 | 484,703 / 467,609 | 467,609 | `township_totals_unreconciled` |
| 511923 | 平昌县 | 862,620 | 641,706 / 658,644 | 658,644 | `township_totals_unreconciled` |
| 512002 | 雁江区 | 905,729 | 852,379 / 867,119 | 867,119 | `township_totals_unreconciled` |
| 512021 | 安岳县 | 1,141,347 | 997,045 / 950,939 | 950,939 | `township_totals_unreconciled` |
| 512022 | 乐至县 | 546,767 | 343,464 / 490,573 | 490,573 | `township_totals_unreconciled` |
| 513224 | 松潘县 | 72,309 | 71,767 / 66,937 | 66,937 | `township_totals_unreconciled` |
| 513231 | 阿坝县 | 72,391 | 49,293 / 80,467 | 80,467 | `township_totals_unreconciled` |
| 513301 | 康定市 | 130,142 | 88,743 / 126,785 | 126,785 | `township_totals_unreconciled` |
| 513423 | 盐源县 | 350,176 | 240,304 / 340,898 | 340,898 | `township_totals_unreconciled` |
| 513425 | 会理市 | 430,066 | 353,322 / 390,531 | 390,531 | `township_totals_unreconciled` |
| 513426 | 会东县 | 362,944 | 317,996 / 346,082 | 346,082 | `township_totals_unreconciled` |
| 513435 | 甘洛县 | 195,100 | 192,415 / 205,991 | 205,991 | `township_totals_unreconciled` |

## 贵州（66）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 520102 | 南明区 | 829,326 | 475,347 / 1,047,792 | 1,047,792 | `township_totals_unreconciled` |
| 520103 | 云岩区 | 956,906 | 546,401 / 1,056,819 | 1,056,819 | `township_totals_unreconciled` |
| 520111 | 花溪区 | 607,051 | 388,331 / 966,276 | 966,276 | `township_totals_unreconciled` |
| 520112 | 乌当区 | 209,715 | 166,289 / 336,363 | 336,363 | `township_totals_unreconciled` |
| 520113 | 白云区 | 264,496 | 199,564 / 456,250 | 456,250 | `township_totals_unreconciled` |
| 520115 | 观山湖区 | 183,704 | 82,728 / 642,634 | 642,634 | `township_totals_unreconciled` |
| 520121 | 开阳县 | 358,248 | 265,292 / 343,871 | 343,871 | `township_totals_unreconciled` |
| 520122 | 息烽县 | 212,897 | 152,340 / 219,835 | 219,835 | `township_totals_unreconciled` |
| 520201 | 钟山区 | 584,223 | 267,168 / 674,249 | 674,249 | `township_totals_unreconciled` |
| 520203 | 六枝特区 | 495,162 | 317,103 / 536,873 | 536,873 | `township_totals_unreconciled` |
| 520221 | 水城区 | 736,602 | 644,987 / 746,407 | 746,407 | `township_totals_unreconciled` |
| 520281 | 盘州市 | 1,035,345 | 690,337 / 1,074,073 | 1,074,073 | `township_totals_unreconciled` |
| 520302 | 红花岗区 | 819,241 | 690,497 / 971,337 | 971,337 | `township_totals_unreconciled` |
| 520304 | 播州区 | 671,842 | 544,652 / 761,491 | 761,491 | `township_totals_unreconciled` |
| 520322 | 桐梓县 | 521,840 | 384,435 / 529,471 | 529,471 | `township_totals_unreconciled` |
| 520324 | 正安县 | 389,634 | 342,259 / 396,159 | 396,159 | `township_totals_unreconciled` |
| 520326 | 务川仡佬族苗族自治县 | 321,657 | 245,549 / 308,466 | 308,466 | `township_totals_unreconciled` |
| 520329 | 余庆县 | 234,739 | 167,695 / 223,952 | 223,952 | `township_totals_unreconciled` |
| 520330 | 习水县 | 523,180 | 383,577 / 584,947 | 584,947 | `township_totals_unreconciled` |
| 520403 | 平坝区 | 297,990 | 236,470 / 347,060 | 347,060 | `township_totals_unreconciled` |
| 520422 | 普定县 | 378,452 | 267,452 / 376,285 | 376,285 | `township_totals_unreconciled` |
| 520423 | 镇宁布依族苗族自治县 | 284,063 | 202,806 / 299,696 | 299,696 | `township_totals_unreconciled` |
| 520424 | 关岭布依族苗族自治县 | 301,363 | 248,128 / 283,497 | 283,497 | `township_totals_unreconciled` |
| 520425 | 紫云苗族布依族自治县 | 270,345 | 215,103 / 293,651 | 293,651 | `township_totals_unreconciled` |
| 520502 | 七星关区 | 1,137,383 | 829,336 / 1,305,066 | 1,305,066 | `township_totals_unreconciled` |
| 520521 | 大方县 | 776,324 | 585,024 / 857,578 | 857,578 | `township_totals_unreconciled` |
| 520522 | 黔西市 | 695,947 | 531,544 / 732,008 | 732,008 | `township_totals_unreconciled` |
| 520523 | 金沙县 | 560,575 | 384,298 / 544,033 | 544,033 | `township_totals_unreconciled` |
| 520524 | 织金县 | 784,119 | 629,868 / 815,661 | 815,661 | `township_totals_unreconciled` |
| 520525 | 纳雍县 | 670,272 | 561,107 / 716,703 | 716,703 | `township_totals_unreconciled` |
| 520526 | 威宁彝族回族苗族自治县 | 1,263,521 | 1,010,644 / 1,280,116 | 1,280,116 | `township_totals_unreconciled` |
| 520527 | 赫章县 | 649,357 | 557,069 / 648,471 | 648,471 | `township_totals_unreconciled` |
| 520602 | 碧江区 | 295,092 | 185,821 / 442,076 | 442,076 | `township_totals_unreconciled` |
| 520603 | 万山区 | 114,396 | 64,629 / 160,624 | 160,624 | `township_totals_unreconciled` |
| 520621 | 江口县 | 172,761 | 121,809 / 184,764 | 184,764 | `township_totals_unreconciled` |
| 520622 | 玉屏侗族自治县 | 118,525 | 52,502 / 150,457 | 150,457 | `township_totals_unreconciled` |
| 520623 | 石阡县 | 304,387 | 247,415 / 297,086 | 297,086 | `township_totals_unreconciled` |
| 520624 | 思南县 | 499,336 | 365,129 / 457,745 | 457,745 | `township_totals_unreconciled` |
| 520625 | 印江土家族苗族自治县 | 284,220 | 174,308 / 294,490 | 294,490 | `township_totals_unreconciled` |
| 520626 | 德江县 | 367,920 | 291,051 / 393,596 | 393,596 | `township_totals_unreconciled` |
| 522301 | 兴义市 | 783,120 | 700,486 / 1,004,132 | 1,004,132 | `township_totals_unreconciled` |
| 522302 | 兴仁市 | 417,919 | 349,730 / 425,770 | 425,770 | `township_totals_unreconciled` |
| 522323 | 普安县 | 254,247 | 178,022 / 242,958 | 242,958 | `township_totals_unreconciled` |
| 522324 | 晴隆县 | 246,809 | 191,351 / 234,162 | 234,162 | `township_totals_unreconciled` |
| 522325 | 贞丰县 | 303,883 | 176,124 / 307,313 | 307,313 | `township_totals_unreconciled` |
| 522326 | 望谟县 | 251,966 | 208,869 / 235,243 | 235,243 | `township_totals_unreconciled` |
| 522327 | 册亨县 | 190,413 | 156,163 / 189,709 | 189,709 | `township_totals_unreconciled` |
| 522328 | 安龙县 | 356,255 | 206,403 / 375,825 | 375,825 | `township_totals_unreconciled` |
| 522601 | 凯里市 | 522,622 | 393,155 / 709,057 | 709,057 | `township_totals_unreconciled` |
| 522624 | 三穗县 | 155,735 | 96,817 / 162,798 | 162,798 | `township_totals_unreconciled` |
| 522626 | 岑巩县 | 162,444 | 124,183 / 168,441 | 168,441 | `township_totals_unreconciled` |
| 522629 | 剑河县 | 180,624 | 141,344 / 188,507 | 188,507 | `township_totals_unreconciled` |
| 522630 | 台江县 | 112,319 | 72,739 / 122,861 | 122,861 | `township_totals_unreconciled` |
| 522631 | 黎平县 | 391,047 | 328,725 / 412,813 | 412,813 | `township_totals_unreconciled` |
| 522632 | 榕江县 | 286,322 | 216,224 / 297,572 | 297,572 | `township_totals_unreconciled` |
| 522635 | 麻江县 | 124,030 | 80,883 / 131,081 | 131,081 | `township_totals_unreconciled` |
| 522701 | 都匀市 | 443,721 | 222,319 / 529,688 | 529,688 | `township_totals_unreconciled` |
| 522702 | 福泉市 | 283,904 | 170,090 / 297,899 | 297,899 | `township_totals_unreconciled` |
| 522723 | 贵定县 | 231,118 | 107,112 / 250,146 | 250,146 | `township_totals_unreconciled` |
| 522725 | 瓮安县 | 380,318 | 291,061 / 395,536 | 395,536 | `township_totals_unreconciled` |
| 522726 | 独山县 | 265,212 | 185,167 / 264,266 | 264,266 | `township_totals_unreconciled` |
| 522727 | 平塘县 | 228,560 | 146,954 / 234,417 | 234,417 | `township_totals_unreconciled` |
| 522728 | 罗甸县 | 257,236 | 182,370 / 257,551 | 257,551 | `township_totals_unreconciled` |
| 522730 | 龙里县 | 180,865 | 51,971 / 236,221 | 236,221 | `township_totals_unreconciled` |
| 522731 | 惠水县 | 342,647 | 287,138 / 395,878 | 395,878 | `township_totals_unreconciled` |
| 522732 | 三都水族自治县 | 283,139 | 240,236 / 276,347 | 276,347 | `township_totals_unreconciled` |

## 云南（35）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 530113 | 东川区 | 271,917 | 144,030 / 260,744 | 260,744 | `township_totals_unreconciled` |
| 530115 | 晋宁区 | 283,784 | 172,642 / 346,268 | 346,268 | `township_totals_unreconciled` |
| 530124 | 富民县 | 145,554 | 66,476 / 149,506 | 149,506 | `township_totals_unreconciled` |
| 530125 | 宜良县 | 419,399 | 254,470 / 384,875 | 384,875 | `township_totals_unreconciled` |
| 530127 | 嵩明县 | 287,095 | 172,129 / 410,929 | 410,929 | `township_totals_unreconciled` |
| 530128 | 禄劝彝族苗族自治县 | 396,404 | 319,999 / 378,881 | 378,881 | `township_totals_unreconciled` |
| 530129 | 寻甸回族彝族自治县 | 457,068 | 325,672 / 460,739 | 460,739 | `township_totals_unreconciled` |
| 530302 | 麒麟区 | 740,747 | 245,590 / 996,279 | 996,279 | `township_totals_unreconciled` |
| 530303 | 沾益区 | 431,058 | 229,905 / 405,305 | 405,305 | `township_totals_unreconciled` |
| 530304 | 马龙区 | 184,989 | 101,059 / 193,137 | 193,137 | `township_totals_unreconciled` |
| 530322 | 陆良县 | 622,397 | 496,876 / 599,266 | 599,266 | `township_totals_unreconciled` |
| 530323 | 师宗县 | 392,361 | 273,665 / 376,902 | 376,902 | `township_totals_unreconciled` |
| 530324 | 罗平县 | 549,680 | 413,249 / 535,565 | 535,565 | `township_totals_unreconciled` |
| 530325 | 富源县 | 722,640 | 596,939 / 675,229 | 675,229 | `township_totals_unreconciled` |
| 530326 | 会泽县 | 908,292 | 753,964 / 794,279 | 794,279 | `township_totals_unreconciled` |
| 530381 | 宣威市 | 1,302,891 | 1,153,730 / 1,189,813 | 1,189,813 | `township_totals_unreconciled` |
| 530427 | 新平彝族傣族自治县 | 285,344 | 136,983 / 262,771 | 262,771 | `township_totals_unreconciled` |
| 530428 | 元江哈尼族彝族傣族自治县 | 217,399 | 144,546 / 195,647 | 195,647 | `township_totals_unreconciled` |
| 530502 | 隆阳区 | 935,618 | 492,456 / 903,081 | 903,081 | `township_totals_unreconciled` |
| 530627 | 镇雄县 | 1,328,371 | 1,195,765 / 1,349,795 | 1,349,795 | `township_totals_unreconciled` |
| 530681 | 水富市 | 102,143 | 29,860 / 103,532 | 103,532 | `township_totals_unreconciled` |
| 530702 | 古城区 | 211,151 | 186,190 / 288,787 | 288,787 | `township_totals_unreconciled` |
| 530923 | 永德县 | 369,702 | 306,852 / 328,864 | 328,864 | `township_totals_unreconciled` |
| 530926 | 耿马傣族佤族自治县 | 296,302 | 156,011 / 285,683 | 285,683 | `township_totals_unreconciled` |
| 530927 | 沧源佤族自治县 | 179,098 | 155,568 / 160,262 | 160,262 | `township_totals_unreconciled` |
| 532503 | 蒙自市 | 417,156 | 207,223 / 585,976 | 585,976 | `township_totals_unreconciled` |
| 532601 | 文山市 | 481,505 | 260,204 / 623,772 | 623,772 | `township_totals_unreconciled` |
| 532801 | 景洪市 | 519,935 | 326,134 / 642,737 | 642,737 | `township_totals_unreconciled` |
| 532822 | 勐海县 | 331,850 | 268,331 / 353,720 | 353,720 | `township_totals_unreconciled` |
| 532823 | 勐腊县 | 281,730 | 218,525 / 304,950 | 304,950 | `township_totals_unreconciled` |
| 532924 | 宾川县 | 348,754 | 339,113 / 341,319 | 341,319 | `township_totals_unreconciled` |
| 533102 | 瑞丽市 | 180,627 | 166,721 / 267,638 | 267,638 | `township_totals_unreconciled` |
| 533103 | 芒市 | 389,891 | 338,414 / 439,931 | 439,931 | `township_totals_unreconciled` |
| 533124 | 陇川县 | 181,580 | 138,338 / 181,364 | 181,364 | `township_totals_unreconciled` |
| 533401 | 香格里拉市 | 172,988 | 153,066 / 186,412 | 186,412 | `township_totals_unreconciled` |

## 西藏（6）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 540102 | 城关区 | 279,074 | 206,827 / 478,275 | 478,275 | `township_totals_unreconciled` |
| 540234 | 吉隆县 | 14,972 | 10,925 / 17,536 | 17,536 | `township_totals_unreconciled` |
| 540402 | 巴宜区 | 54,702 | 15,592 / 84,254 | 84,254 | `township_totals_unreconciled` |
| 540522 | 贡嘎县 | 45,708 | 38,200 / 53,701 | 53,701 | `township_totals_unreconciled` |
| 540630 | 双湖县 | 10,500 | 11,999 / 10,881 | 10,881 | `township_totals_unreconciled` |
| 542522 | 札达县 | 6,883 | 5,955 / 8,454 | 8,454 | `township_totals_unreconciled` |

## 陕西（19）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 610112 | 未央区 | 806,811 | 720,240 / 1,891,363 | 1,891,363 | `township_totals_unreconciled` |
| 610113 | 雁塔区 | 1,178,529 | 1,051,325 / 2,046,737 | 2,046,737 | `township_totals_unreconciled` |
| 610117 | 高陵区 | 333,477 | 201,172 / 441,814 | 441,814 | `township_totals_unreconciled` |
| 610304 | 陈仓区 | 595,075 | 435,301 / 479,179 | 479,179 | `township_totals_unreconciled` |
| 610428 | 长武县 | 167,570 | 169,860 / 148,404 | 148,404 | `township_totals_unreconciled` |
| 610502 | 临渭区 | 877,142 | 817,866 / 920,044 | 920,044 | `township_totals_unreconciled` |
| 610523 | 大荔县 | 693,392 | 569,299 / 592,888 | 592,888 | `township_totals_unreconciled` |
| 610526 | 蒲城县 | 743,000 | 592,931 / 662,603 | 662,603 | `township_totals_unreconciled` |
| 610603 | 安塞区 | 171,552 | 113,650 / 163,135 | 163,135 | `township_totals_unreconciled` |
| 610722 | 城固县 | 464,903 | 429,141 / 442,035 | 442,035 | `township_totals_unreconciled` |
| 610802 | 榆阳区 | 637,617 | 516,199 / 967,639 | 967,639 | `township_totals_unreconciled` |
| 610803 | 横山区 | 288,053 | 179,637 / 283,918 | 283,918 | `township_totals_unreconciled` |
| 610826 | 绥德县 | 296,088 | 275,990 / 255,294 | 255,294 | `township_totals_unreconciled` |
| 610881 | 神木市 | 455,493 | 217,647 / 571,869 | 571,869 | `township_totals_unreconciled` |
| 610902 | 汉滨区 | 870,126 | 804,371 / 894,853 | 894,853 | `township_totals_unreconciled` |
| 610924 | 紫阳县 | 283,947 | 238,303 / 260,971 | 260,971 | `township_totals_unreconciled` |
| 611021 | 洛南县 | 441,613 | 304,837 / 365,736 | 365,736 | `township_totals_unreconciled` |
| 611024 | 山阳县 | 422,255 | 378,017 / 359,967 | 359,967 | `township_totals_unreconciled` |
| 611025 | 镇安县 | 275,862 | 219,875 / 253,786 | 253,786 | `township_totals_unreconciled` |

## 甘肃（9）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 620102 | 城关区 | 1,278,745 | 1,163,757 / 1,484,016 | 1,484,016 | `township_totals_unreconciled` |
| 620104 | 西固区 | 364,050 | 361,151 / 407,010 | 407,010 | `township_totals_unreconciled` |
| 620111 | 红古区 | 136,101 | 81,165 / 143,795 | 143,795 | `township_totals_unreconciled` |
| 620123 | 榆中县 | 437,163 | 209,030 / 473,882 | 473,882 | `township_totals_unreconciled` |
| 620602 | 凉州区 | 1,010,295 | 888,774 / 885,277 | 885,277 | `township_totals_unreconciled` |
| 620902 | 肃州区 | 428,346 | 382,714 / 455,611 | 455,611 | `township_totals_unreconciled` |
| 620922 | 瓜州县 | 148,798 | 122,136 / 129,299 | 129,299 | `township_totals_unreconciled` |
| 621202 | 武都区 | 555,004 | 448,709 / 546,616 | 546,616 | `township_totals_unreconciled` |
| 622901 | 临夏市 | 274,466 | 232,069 / 355,968 | 355,968 | `township_totals_unreconciled` |

## 青海（1）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 632701 | 玉树市 | 120,447 | 57,167 / 141,308 | 141,308 | `township_totals_unreconciled` |

## 宁夏（6）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 640121 | 永宁县 | 218,260 | 150,359 / 321,618 | 321,618 | `township_totals_unreconciled` |
| 640122 | 贺兰县 | 222,981 | 110,920 / 341,507 | 341,507 | `township_totals_unreconciled` |
| 640302 | 利通区 | 379,346 | 376,047 / 460,790 | 460,790 | `township_totals_unreconciled` |
| 640303 | 红寺堡区 | 165,016 | 56,321 / 197,604 | 197,604 | `township_totals_unreconciled` |
| 640323 | 盐池县 | 146,560 | 69,134 / 159,209 | 159,209 | `township_totals_unreconciled` |
| 640402 | 原州区 | 411,854 | 184,541 / 471,329 | 471,329 | `township_totals_unreconciled` |

## 新疆（44）

| 代码 | 县级单元 | 来源 C2010 | 乡镇小计 2010 / 2020 | 2020 七普 | 原因 |
| --- | --- | ---: | --- | ---: | --- |
| 650102 | 天山区 | 696,277 | 551,317 / 652,792 | 652,792 | `township_totals_unreconciled` |
| 650103 | 沙依巴克区 | 664,716 | 500,153 / 799,539 | 799,539 | `township_totals_unreconciled` |
| 650104 | 新市区 | 686,132 | 441,490 / 1,011,440 | 1,011,440 | `township_totals_unreconciled` |
| 650105 | 水磨沟区 | 390,943 | 227,412 / 549,576 | 549,576 | `township_totals_unreconciled` |
| 650106 | 头屯河区 | 247,806 | 240,748 / 419,022 | 419,022 | `township_totals_unreconciled` |
| 650109 | 米东区 | 333,676 | 319,565 / 512,870 | 512,870 | `township_totals_unreconciled` |
| 650203 | 克拉玛依区 | 235,025 | 154,979 / 337,188 | 337,188 | `township_totals_unreconciled` |
| 650502 | 伊州区 | 472,175 | 469,705 / 569,388 | 569,388 | `township_totals_unreconciled` |
| 650521 | 巴里坤哈萨克自治县 | 75,442 | 76,834 / 65,531 | 65,531 | `township_totals_unreconciled` |
| 650522 | 伊吾县 | 24,783 | 25,861 / 38,464 | 38,464 | `township_totals_unreconciled` |
| 652301 | 昌吉市 | 426,253 | 412,572 / 607,441 | 607,441 | `township_totals_unreconciled` |
| 652701 | 博乐市 | 173,495 | 148,604 / 246,706 | 246,706 | `township_totals_unreconciled` |
| 652702 | 阿拉山口市 | 8,525 | 0 / 11,097 | 11,097 | `township_totals_unreconciled` |
| 652722 | 精河县 | 141,593 | 98,125 / 125,968 | 125,968 | `township_totals_unreconciled` |
| 652801 | 库尔勒市 | 519,080 | 341,052 / 779,352 | 779,352 | `township_totals_unreconciled` |
| 652825 | 且末县 | 62,345 | 56,112 / 69,236 | 69,236 | `township_totals_unreconciled` |
| 652827 | 和静县 | 136,967 | 136,007 / 147,859 | 147,859 | `township_totals_unreconciled` |
| 652901 | 阿克苏市 | 496,665 | 494,616 / 715,319 | 715,319 | `township_totals_unreconciled` |
| 652922 | 温宿县 | 207,908 | 204,619 / 266,002 | 266,002 | `township_totals_unreconciled` |
| 652924 | 沙雅县 | 257,502 | 214,351 / 278,516 | 278,516 | `township_totals_unreconciled` |
| 653022 | 阿克陶县 | 199,065 | 195,523 / 226,005 | 226,005 | `township_totals_unreconciled` |
| 653101 | 喀什市 | 584,035 | 246,572 / 782,662 | 782,662 | `township_totals_unreconciled` |
| 653124 | 泽普县 | 206,936 | 178,210 / 214,543 | 214,543 | `township_totals_unreconciled` |
| 653125 | 莎车县 | 762,385 | 702,860 / 860,800 | 860,800 | `township_totals_unreconciled` |
| 653126 | 叶城县 | 454,328 | 453,903 / 525,436 | 525,436 | `township_totals_unreconciled` |
| 653127 | 麦盖提县 | 222,898 | 222,576 / 224,154 | 224,154 | `township_totals_unreconciled` |
| 653223 | 皮山县 | 235,683 | 232,582 / 281,573 | 281,573 | `township_totals_unreconciled` |
| 653226 | 于田县 | 249,899 | 245,830 / 257,038 | 257,038 | `township_totals_unreconciled` |
| 653227 | 民丰县 | 33,932 | 31,424 / 42,649 | 42,649 | `township_totals_unreconciled` |
| 654002 | 伊宁市 | 515,082 | 526,954 / 778,047 | 778,047 | `township_totals_unreconciled` |
| 654004 | 霍尔果斯市 | 56,669 | 52,742 / 71,466 | 71,466 | `township_totals_unreconciled` |
| 654022 | 察布查尔锡伯自治县 | 162,295 | 150,423 / 157,764 | 157,764 | `township_totals_unreconciled` |
| 654023 | 霍城县 | 238,483 | 235,875 / 243,303 | 243,303 | `township_totals_unreconciled` |
| 654201 | 塔城市 | 161,037 | 152,423 / 158,098 | 158,098 | `township_totals_unreconciled` |
| 654202 | 乌苏市 | 298,560 | 244,001 / 262,906 | 262,906 | `township_totals_unreconciled` |
| 654301 | 阿勒泰市 | 190,064 | 186,958 / 221,454 | 221,454 | `township_totals_unreconciled` |
| 654322 | 富蕴县 | 87,886 | 76,809 / 99,748 | 99,748 | `township_totals_unreconciled` |
| 654325 | 青河县 | 58,858 | 49,028 / 61,680 | 61,680 | `township_totals_unreconciled` |
| 659002 | 阿拉尔市 | 243,066 | 230,436 / 328,241 | 328,241 | `township_totals_unreconciled` |
| 659003 | 图木舒克市 | 200,193 | 200,515 / 263,245 | 263,245 | `township_totals_unreconciled` |
| 659006 | 铁门关市 | 85,217 | 86,177 / 104,746 | 104,746 | `township_totals_unreconciled` |
| 659008 | 可克达拉市 | 74,986 | 49,828 / 69,524 | 69,524 | `township_totals_unreconciled` |
| 659009 | 昆玉市 | 36,399 | 32,301 / 63,487 | 63,487 | `township_totals_unreconciled` |
| 659010 | 胡杨河市 | 26,767 | 10,758 / 29,891 | 29,891 | `township_totals_unreconciled` |
