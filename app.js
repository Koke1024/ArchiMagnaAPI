//環境変数の読み込み
require('dotenv').config();

//expressモジュールの読み込み
const express = require('express')
const cors = require('cors');
var morgan = require('morgan');

//expressのインスタンス化
const app = express()
app.use(cors())
// JSON形式のデータを扱う場合
app.use(express.json());
app.use(morgan('combined'));

// URLエンコードされたデータを扱う場合
app.use(express.urlencoded({extended: true}));

const knex = require('knex')({
  client: 'mysql2',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'archi_magna'
  }
});

function CheckRequireParam(req, require) {
  let params = Object.keys(req.body).length > 0 ? req.body : req.query;
  console.log("CheckRequireParam")
  console.log(params)

  for (const r of require) {
    if (!(r in params)) {
      console.log(`${r}なし`)
      throw new Error(`必要なプロパティ[${r}]がありません。`);
    }
    console.log(`${r}あり [${params[r]}]`)
  }

  return true;
}

//GETリクエストの設定
//'/get'でアクセスされた時に、JSONとログを出力するようにする
app.get('/', (req, res) => {
  res.json({"pet": "dog"});
})

app.get('/user/list', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["ROOM_ID"]);
    console.log(req.query.ROOM_ID)
    const rows = await knex('USER_TBL').select("*").where({ROOM_ID: req.query.ROOM_ID});
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get('/user/names', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["ROOM_ID"]);
    console.log(req.query.ROOM_ID)
    const rows = await knex('USER_TBL').select(["USER_ID", "USER_NAME"]).where({ROOM_ID: req.query.ROOM_ID});
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get('/user/info', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["USER_ID", "TOKEN"]);
    const rows = await knex('USER_TBL').select("*").where({USER_ID: req.query.USER_ID, TOKEN: req.query.TOKEN});
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get('/game/log', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["ROOM_ID"]);
    console.log(knex('ACTION_TBL').select("*").where({ROOM_ID: req.query.ROOM_ID}).toQuery())
    const rows = await knex('ACTION_TBL').select("*").where({ROOM_ID: req.query.ROOM_ID});
    console.dir(rows)
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get('/game/log/user', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["ROOM_ID", "USER_ID"]);
    const rows = await knex('ACTION_TBL').select("*").where({ROOM_ID: req.query.ROOM_ID, USER_ID: req.query.USER_ID})
      .whereNotIn('ACTION_ID', [9, 10]);
    console.dir(rows)
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.post('/user/add', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["USER_NAMES", "ROOM_ID"]);
    let newColumns = []
    req.body.USER_NAMES.forEach(r => {
      newColumns.push({USER_NAME: r, ROOM_ID: req.body.ROOM_ID});
    })
    await knex('USER_TBL').insert(newColumns);
    const rows = await knex('USER_TBL').select("*").where({ROOM_ID: req.body.ROOM_ID});
    res.json(rows);
  } catch (error) {
    next(error);
  }
})
app.post('/room/create', async (req, res, next) => {
  try {
    const r = await knex('ROOM_TBL').insert({DAY: 0});
    console.log(r)
    const rows = await knex('ROOM_TBL').select("*").where({ROOM_ID: r[0]});
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
})
app.get('/room/info', async (req, res, next) => {
  try {
    console.log(req.query.TOKEN)
    CheckRequireParam(req, ["TOKEN"]);
    const rows = await knex('ROOM_TBL').select("*").where({TOKEN: req.query.TOKEN});
    res.json(rows);
  } catch (error) {
    next(error);
  }
})
app.get('/room/info_by_user', async (req, res, next) => {
  try {
    console.log(req.query.TOKEN)
    console.log(req.query.USER_ID)
    CheckRequireParam(req, ["TOKEN", "USER_ID"]);
    const rows = await knex('ROOM_TBL')
      .whereIn('ROOM_ID', function () {
        this.select('ROOM_ID')
          .from('USER_TBL')
          .where({USER_ID: req.query.USER_ID, TOKEN: req.query.TOKEN});
      })
      .select('*');
    res.json(rows);
  } catch (error) {
    next(error);
  }
})
app.post('/room/assign/auto', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["ROOM_ID"]);

    const shuffleArray = arr => arr.sort(() => Math.random() - 0.5);

    var team = [[1, 1], [1, 0], [2, 1], [2, 0], [3, 1], [3, 0], [4, 1], [4, 0]];

    var partnerRoleList = [5, 6, 7, 8];

    team = shuffleArray(team);
    partnerRoleList = shuffleArray(partnerRoleList);

    const rows = await knex('USER_TBL').select("USER_ID").where({ROOM_ID: req.body.ROOM_ID});

    if (rows.length !== 8) {
      return res.status(400).json({error: `ルームメンバーが8人でない(${rows.length}人)`});
    }

    console.log(team.join(","));
    console.log(partnerRoleList.join(","));
    const updatePromises = rows.map((row, i) => {
      console.log(`${i}番目：ID:${row.USER_ID} TEAM: ${team[i][0]} isLeader: ${team[i][1]}`)
      var query = knex('USER_TBL')
        .update({TEAM: team[i][0], ROLE: team[i][1] === 1 ? team[i][0] : partnerRoleList.pop()})
        .where({USER_ID: row.USER_ID});
      console.log(query.toQuery());
      return query;
    });

    await Promise.all(updatePromises);
    res.json({success: true});
  } catch (error) {
    next(error);
  }
})

app.post('/room/next', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["ROOM_ID"]);

    await knex('ROOM_TBL')
      .where({ROOM_ID: req.body.ROOM_ID})
      .update({
        PHASE: knex.raw(`
        CASE
          WHEN PHASE = 7 OR DAY = 0 THEN 1
          ELSE PHASE + 1
        END
      `),
        DAY: knex.raw(`
        CASE
          WHEN PHASE = 1 THEN DAY + 1
          ELSE DAY
        END
      `)
      });
    const rows = await knex('ROOM_TBL').select("*").where({ROOM_ID: req.body.ROOM_ID});
    res.json(rows);
  } catch (error) {
    next(error);
  }
})

app.post('/game/action', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["USER_ID", "ACTION_ID", "TARGET", "DAY", "ROOM_ID"]);

    await knex('ACTION_TBL')
      .insert({ACTION_ID: req.body.ACTION_ID, USER_ID: req.body.USER_ID, ACTION_TARGET: req.body.TARGET, DAY: req.body.DAY, ROOM_ID: req.body.ROOM_ID});
    res.json({})
  } catch (error) {
    next(error);
  }
})

app.post('/user/update', async (req, res, next) => {
  try {
    CheckRequireParam(req, ["ROOM_ID", "USERS"]);

    const { ROOM_ID, USERS } = req.body;

    // 全ユーザーの更新クエリを並列実行
    await Promise.all(
      Object.values(USERS).map((user) => {
        return knex('USER_TBL')
          .where({USER_ID: user.USER_ID, ROOM_ID: ROOM_ID})
          .increment({
            MANA: user.MANA,
            HP: user.HP
          });
      })
    );

    // ルーム情報を取得
    const roomRows = await knex('ROOM_TBL').select("*").where({ROOM_ID: ROOM_ID});
    const roomInfo = roomRows[0];

    // HP変更のアクションログを並列挿入
    await Promise.all(
      Object.values(USERS)
        .filter(user => user.HP !== 0)
        .map(user =>
          knex('ACTION_TBL').insert({
            USER_ID: user.USER_ID,
            ROOM_ID: ROOM_ID,
            DAY: roomInfo.DAY,
            ACTION_ID: 9,
            ACTION_TARGET: `[${user.HP}]`
          })
        )
    );

    // MANA変更のアクションログを並列挿入
    await Promise.all(
      Object.values(USERS)
        .filter(user => user.MANA !== 0)
        .map(user =>
          knex('ACTION_TBL').insert({
            USER_ID: user.USER_ID,
            ROOM_ID: ROOM_ID,
            DAY: roomInfo.DAY,
            ACTION_ID: 10,
            ACTION_TARGET: `[${user.MANA}]`
          })
        )
    );

    // 更新後のユーザー情報を取得して返却
    const rows = await knex('USER_TBL').select("*").where({ROOM_ID: ROOM_ID});
    res.json(rows);
  } catch (err) {
    next(err);
  }
})

app.post('/truncate', async (req, res, next) => {
  try {
    console.log("truncate all!")
    await knex('ROOM_TBL').truncate();
    await knex('ACTION_TBL').truncate();
    await knex('USER_TBL').truncate();
    await knex('PLEDGE_TBL').truncate();
    console.log("truncate completed")
    res.json({})
  } catch (error) {
    next(error);
  }
})

// エラーハンドリングミドルウェア
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

//ポート番号を環境変数から取得、デフォルトは8080
const PORT = process.env.PORT || 8080;

//サーバーを待ちの状態にする。
//またサーバーが起動したことがわかるようにログを出力する
app.listen(PORT, () => {
  console.log(`サーバー起動中 - Port: ${PORT}`);
});