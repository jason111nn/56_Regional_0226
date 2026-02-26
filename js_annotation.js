const { createApp } = Vue

createApp({
    // --- 【第一部分：變數定義】 ---
    data() {
        return {
            // 1. UI 狀態開關 (Boolean)
            open: false,            // 行動裝置選單開關
            isError: false,         // 表單送出是否出錯
            isLoading: false,       // API 加載狀態
            isSpeaking: false,      // 語音朗讀中狀態

            // 2. 切換索引 (Index/Key)
            activeRegion: null,     // 當前選中的地圖區域 (north, south...)
            activeIndex: 0,         // 文化/美食體驗的輪播索引
            activeCategory: 'transportation', // 實用資訊的分類切換

            // 3. API 資料容器 (從後端抓回來放這裡)
            regions: {},            // 區域導覽資料
            usefulItems: {},        // 實用資訊列表
            csrfToken: '',          // 安全驗證碼 (防止跨站攻擊)
            feedbackMsg: '',        // 表單送出後的提示訊息

            // 4. TTS 語音相關
            speechInstance: null,   // 存放語音物件
            ttsText: '台灣觀光署：電話 +886-2-0000-0000...', // 預設朗讀文字
            isTtsSupported: 'speechSynthesis' in window, // 檢查瀏覽器是否支援語音

            // 5. 靜態展示資料 (模擬賽中若 API 沒給，就得手寫在這裡)
            experiences: [
                {
                    name: '文化體驗',
                    images: [
                        { full: './path/to/img.jpg', low: './path/to/low.jpg', title: '標題', desc: '描述' },
                        // ... 更多圖片
                    ]
                },
                { name: '在地美食', images: [ /* ... */] }
            ],
            categoryMap: {
                'transportation': { label: '交通運輸', icon: './icons/icon-train.svg' },
                'accommodation': { label: '住宿推薦', icon: './icons/icon-landmark.svg' },
                'shopping': { label: '購物指南', icon: './icons/icon-utensils.svg' }
            },

            // 6. 表單綁定 (v-model)
            form: {
                name: '', email: '', country: '', interests: '', message: ''
            },
        }
    },

    // --- 【第二部分：計算屬性】 ---
    computed: {
        // 根據 activeIndex 自動計算目前要顯示哪一個體驗活動
        currentExp() {
            return this.experiences[this.activeIndex];
        }
    },

    // --- 【第三部分：初始化掛載】 ---
    mounted() {
        // A. 監聽視窗大小：若切換回桌面版，自動關閉手機選單
        window.addEventListener('resize', () => {
            if (window.innerWidth >= 760) this.open = false;
        });

        // B. 執行初始 API 抓取
        this.getRegions();
        this.getInfoItems();
        this.getCsrfToken();

        // C. 建立「滾動淡入」監測 (Intersection Observer)
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                // 如果元素進入畫面，加上 .show 這個 CSS class
                if (entry.isIntersecting) entry.target.classList.add('show');
                else entry.target.classList.remove('show');
            });
        }, { threshold: 0.1 });

        // 延遲偵測，確保 DOM 已經渲染完成
        setTimeout(() => {
            document.querySelectorAll('.scroll-fade').forEach((el) => observer.observe(el));
        }, 100);
    },

    // --- 【第四部分：功能函式】 ---
    methods: {
        // 1. 抓取區域資料並「分類重組」
        getRegions() {
            fetch('./api/getRegions.php')
                .then(res => res.json())
                .then(data => {
                    const organized = {};
                    data.forEach(item => {
                        const key = item.key;
                        // 如果這個區域(如 north)還沒建立過，先初始化結構
                        if (!organized[key]) {
                            organized[key] = { key, color: item.color, summary: item.summary, list: [] };
                        }
                        // 把景點塞進對應區域的 list 裡
                        organized[key].list.push({ id: item.id, name: item.name, desc: item.description });
                    });
                    this.regions = organized;
                });
        },

        // 2. 抓取實用資訊 (邏輯與上方類似，按 category 分組)
        getInfoItems() {
            fetch('./api/getItem.php')
                .then(res => res.json())
                .then(data => {
                    const organized = {};
                    // 先根據 categoryMap 初始化分類桶子
                    Object.keys(this.categoryMap).forEach(key => organized[key] = []);

                    data.forEach(item => {
                        const cat = item.category;
                        if (organized[cat]) {
                            // 處理圖示路徑轉換 (標籤 #i 轉為 icon 字樣)
                            const iconPath = item.icon ? `./media_files/icons/${item.icon.replace('#i', 'icon')}.svg` : null;
                            organized[cat].push({ id: item.id, title: item.title, body: item.body, icon: iconPath });
                        }
                    });
                    this.usefulItems = organized;
                });
        },

        // 3. 地圖連動：點擊地圖後捲動到對應卡片
        focusRegion(key) {
            this.activeRegion = key;
            this.$nextTick(() => { // 等 Vue 更新完畫面後再執行捲動
                const element = document.getElementById('card-' + key);
                if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        },

        // 4. TTS 語音控制
        speakText() {
            if (!this.isTtsSupported) return;
            window.speechSynthesis.cancel(); // 先停止之前的聲音
            this.speechInstance = new SpeechSynthesisUtterance(this.ttsText);
            this.speechInstance.lang = 'zh-TW';
            this.speechInstance.onend = () => this.isSpeaking = false;
            window.speechSynthesis.speak(this.speechInstance);
            this.isSpeaking = true;
        },
        stopText() {
            window.speechSynthesis.cancel();
            this.isSpeaking = false;
        },

        // 5. 安全驗證與表單送出
        getCsrfToken() {
            fetch('./api/csrf.php').then(res => res.json()).then(data => this.csrfToken = data.token);
        },
        submitForm() {
            this.isLoading = true;
            this.feedbackMsg = '傳送中...';

            fetch('./api/feedback-json.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...this.form, csrf_token: this.csrfToken })
            })
                .then(res => res.json())
                .then(data => {
                    this.isLoading = false;
                    this.feedbackMsg = data.message;
                    this.isError = !data.status;
                    if (data.status) {
                        // 成功後清空表單並重新獲取 Token
                        this.form = { name: '', email: '', country: '', interests: '', message: '' };
                        this.getCsrfToken();
                    }
                });
        }
    }
}).mount('#app')

const { createApp } = Vue

createApp({
    data() {
        return {
            //定義
        }
    },
    computed: {
        //計算屬性
    },
    mounted() {
        //初始化
    },
    methods: {
        //功能
    }
}).mount('#app')