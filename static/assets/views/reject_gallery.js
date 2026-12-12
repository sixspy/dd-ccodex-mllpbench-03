(function () {
  function parseDetail(raw) {
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  window.RejectGalleryView = {
    props: ["refreshTick"],
    data: function () {
      return { rows: [], archive: [] };
    },
    watch: {
      refreshTick: function () {
        this.load();
      },
    },
    mounted: function () {
      this.load();
    },
    methods: {
      load: async function () {
        const rej = await window.MllpApi.rejects();
        if (rej.status === 200) {
          this.rows = (rej.data.rows || []).map(function (row) {
            const parsed = parseDetail(row.detail);
            return Object.assign({}, row, {
              parsed: parsed,
              isSegLenLie: row.reason === "seg_len_lie",
            });
          });
        }
        const arc = await window.MllpApi.archive();
        if (arc.status === 200) {
          this.archive = arc.data.rows || [];
        }
      },
    },
    template: `
    <section class="panel reject-gallery">
      <header>
        <h2>拒收廊与归档旁路</h2>
        <p class="muted">在途与归档分栏展示，避免 archive_mix 混读；seg_len_lie 留证含原报与口径。</p>
      </header>
      <div class="split">
        <div>
          <h3>拒收廊</h3>
          <ul class="timeline">
            <li v-for="row in rows" :key="row.id">
              <strong>{{ row.control_id || '（无控制号）' }}</strong>
              <span :class="row.isSegLenLie ? 'status-reject' : ''">{{ row.reason }}</span>
              <div v-if="row.isSegLenLie && row.parsed" class="evidence-box">
                <p>落库口径：{{ row.parsed.policy }}（乙路径 · 拒收廊隔离留证）</p>
                <p>问题码：{{ (row.parsed.issues || []).join('；') }}</p>
                <p>原报字节：{{ row.parsed.byte_size }}</p>
                <pre class="payload-pre">{{ row.parsed.payload_text }}</pre>
              </div>
              <small>{{ row.created_at }}</small>
            </li>
          </ul>
          <p v-if="!rows.length" class="muted">拒收廊暂无记录。</p>
        </div>
        <div>
          <h3>只读归档</h3>
          <ul class="timeline muted-archive">
            <li v-for="row in archive" :key="row.id">
              {{ row.control_id }} · {{ row.message_type }}
              <small>{{ row.archived_at }}</small>
            </li>
          </ul>
        </div>
      </div>
    </section>
    `,
  };
})();
