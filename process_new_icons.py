import os
import convert_assets as CA

names = ['r_altar','r_beacon','r_slag','r_chainring','r_thaw','r_keystone','k_procession','k_patrol']
for n in names:
    try:
        sz = CA.save_icon(n)
        print(n, sz)
    except SystemExit as e:
        print('FAIL', n, e)
    except Exception as e:
        print('ERR', n, repr(e))
