(function () {
  window.InboundHallView = {
    props: ["tokenReady"],
    emits: ["ingested"],
    data: function () {
      return {
        payload: "",
        facility: "LAB",
        busy: false,
        lastReport: null,
        batchReports: null,
        hexPreview: "",
        queue: null,
      };
    },
    mounted: function () {
      this.refreshQueue();
    },
    computed: {
      lastRejected: function () {
        return !!(this.lastReport && this.lastReport.status === "rejected");
      },
      segLenLieHit: function () {
        var issues = (this.lastReport && this.lastReport.issues) || [];
        return issues.some(function (code) {
          return String(code).indexOf("seg_len_lie") === 0;
        });
      },
    },
    methods: {
      refreshQueue: async function () {
        const res = await window.MllpApi.queueStats();
        if (res.status === 200) {
          this.queue = res.data;
        }
      },
      submit: async function () {
        if (!this.payload.trim()) {
          return;
        }
        this.busy = true;
        this.batchReports = null;
        const res = await window.MllpApi.ingestText(this.payload, this.facility);
        this.busy = false;
        if (res.status === 200 && res.data.report) {
          this.lastReport = res.data.report;
          this.$emit("ingested");
          this.refreshQueue();
        }
      },
      loadSample: async function () {
        this.busy = true;
        const res = await window.MllpApi.ingestSample();
        this.busy = false;
        if (res.data && res.data.payload_text) {
          this.payload = res.data.payload_text;
          this.lastReport = res.data.report;
          this.batchReports = null;
          this.$emit("ingested");
          this.refreshQueue();
        }
      },
      loadSlg03: async function () {
        this.busy = true;
        const res = await window.MllpApi.ingestSlg03();
        this.busy = false;
        if (res.status === 200 && res.data.report) {
          // 原始报文如实回填，不做字段齐套渲染；处置结论以拒收报告为准
          this.payload = res.data.payload_text;
          this.lastReport = res.data.report;
          this.batchReports = null;
          this.$emit("ingested");
          this.refreshQueue();
        }
      },
      loadSlg03Batch: async function () {
        this.busy = true;
        const res = await window.MllpApi.ingestSlg03Batch();
        this.busy = false;
        if (res.status === 200 && res.data.reports) {
          this.batchReports = res.data.reports;
          this.lastReport = null;
          this.hexPreview = res.data.hex_preview || "";
          this.$emit("ingested");
          this.refreshQueue();
        }
      },
    },
    template: `
    <section class="panel inbound-hall">
      <header>
        <h2>入站大厅</h2>
        <p class="muted">粘贴 HL7 文本或加载样本 ORU，经 MLLP 逻辑落册。</p>
      </header>
      <div class="queue-banner" v-if="queue">
        在途深度：{{ queue.depth }}
        <span :class="queue.soft_green ? 'pill ok' : 'pill warn'">软阈 {{ queue.soft_limit }}</span>
      </div>
      <div v-if="lastRejected && segLenLieHit" class="reject-banner">
        <strong>拒收 · seg_len_lie</strong>
        <p>该报文含声明字节长度不实的 SEG 段，已剥入拒收廊持久化留证，正式落地册零增、不占在途深度。</p>
      </div>
      <label>发送设施</label>
      <select v-model="facility">
        <option value="LAB">检验 LAB</option>
        <option value="REG">挂号 REG</option>
        <option value="RIS">放射 RIS</option>
      </select>
      <label>HL7 载荷</label>
      <textarea v-model="payload" rows="12" placeholder="MSH|..."></textarea>
      <div class="actions">
        <button :disabled="busy" @click="submit">提交入站</button>
        <button class="secondary" :disabled="busy" @click="loadSample">注入样本 ORU</button>
        <button class="secondary" :disabled="busy" @click="loadSlg03">注入 ML-SLG-03 虚报段</button>
        <button class="secondary" :disabled="busy" @click="loadSlg03Batch">注入同批混装（合规+虚报）</button>
      </div>
      <div v-if="lastReport" class="report-box">
        <h3>最近报告</h3>
        <p>控制号：{{ lastReport.control_id }}</p>
        <p>
          状态：<span :class="lastRejected ? 'status-reject' : 'status-ok'">{{ lastReport.status }}</span>
        </p>
        <p :class="{ 'danger-line': segLenLieHit }">问题：{{ $root.fmtIssues(lastReport.issues) }}</p>
      </div>
      <div v-if="batchReports" class="report-box">
        <h3>同批处置（乙路径：拒收廊隔离留证，合规照常升册）</h3>
        <ul class="timeline">
          <li v-for="(rep, idx) in batchReports" :key="idx">
            <strong>{{ rep.control_id || '（无控制号）' }}</strong>
            <span :class="rep.status === 'rejected' ? 'status-reject' : 'status-ok'">{{ rep.status }}</span>
            <small>{{ $root.fmtIssues(rep.issues) }}</small>
          </li>
        </ul>
        <pre v-if="hexPreview" class="hex-box">{{ hexPreview }}</pre>
      </div>
    </section>
    `,
  };
})();
