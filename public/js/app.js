// Smart Contract details (Replace with your actual deployed contract address and ABI)
const CONTRACT_ADDRESS = "0xd9145CCE52D386f254917e481eB44e9943F39138";
const CONTRACT_ABI = [
	{
		"inputs": [
			{ "internalType": "string", "name": "_certHash", "type": "string" },
			{ "internalType": "string", "name": "_issuerName", "type": "string" }
		],
		"name": "issueCertificate",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{ "internalType": "string", "name": "_certHash", "type": "string" }
		],
		"name": "revokeCertificate",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{ "internalType": "string", "name": "_certHash", "type": "string" }
		],
		"name": "verifyCertificate",
		"outputs": [
			{ "internalType": "bool", "name": "exists", "type": "bool" },
			{ "internalType": "bool", "name": "isValid", "type": "bool" },
			{ "internalType": "string", "name": "issuerName", "type": "string" },
			{ "internalType": "uint256", "name": "issueDate", "type": "uint256" }
		],
		"stateMutability": "view",
		"type": "function"
	}
];

let provider;
let signer;
let contract;

// Initialize Ethers.js
async function initWeb3() {
    if (window.ethereum) {
        provider = new ethers.BrowserProvider(window.ethereum);
        try {
            const network = await provider.getNetwork();
            console.log("Connected to network:", network.name);
            contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
        } catch (error) {
            console.error("Error initializing Web3:", error);
        }
    }
}
initWeb3();

// --- HOME PAGE LOGIC ---
const verifyCodeForm = document.getElementById('verifyCodeForm');
const verifyFileForm = document.getElementById('verifyFileForm');
const resultBox = document.getElementById('resultBox');

if (verifyCodeForm) {
    verifyCodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = document.getElementById('certCodeInput').value;
        const res = await fetch('/verify-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ certCode: code })
        });
        const data = await res.json();
        handleVerifyResult(data);
    });
}

if (verifyFileForm) {
    verifyFileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fileInput = document.getElementById('certFileInput');
        const formData = new FormData();
        formData.append('certFile', fileInput.files[0]);

        const res = await fetch('/verify-file', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        handleVerifyResult(data, data.hash);
    });
}

async function handleVerifyResult(data, fileHash = null) {
    resultBox.classList.remove('hidden', 'valid', 'invalid');
    const resultStatus = document.getElementById('resultStatus');
    const resultDetails = document.getElementById('resultDetails');
    const bcStatus = document.getElementById('blockchainStatus');
    
    if (data.success && data.cert) {
        // Exists in DB, verify with Smart Contract
        let hashToVerify = fileHash || data.cert.FileHash;
        bcStatus.innerHTML = '<span class="loader"></span> Đang xác thực với Blockchain...';
        
        try {
            if (contract && CONTRACT_ADDRESS !== "0xYourDeployedContractAddressHere") {
                const bcData = await contract.verifyCertificate(hashToVerify);
                if (bcData.exists && bcData.isValid) {
                    showValid(data.cert);
                } else if (bcData.exists && !bcData.isValid) {
                    showInvalid("Chứng chỉ đã bị Thu Hồi (Revoked) trên Blockchain!", data.cert.CertCode);
                } else {
                    showInvalid("Không tìm thấy hash này trên Blockchain (Dữ liệu không khớp)!", data.cert.CertCode);
                }
            } else {
                // Mock behavior if contract not deployed
                bcStatus.innerHTML = '<span style="color:orange">⚠️ Bỏ qua Web3 do chưa cấu hình Smart Contract. Sử dụng CSDL.</span>';
                if (data.cert.Status === 'Valid') showValid(data.cert);
                else showInvalid("Chứng chỉ đã bị thu hồi.", data.cert.CertCode);
            }
        } catch (err) {
            console.error(err);
            bcStatus.innerHTML = '<span style="color:red">Lỗi khi kết nối Blockchain!</span>';
            showValid(data.cert); // fallback db
        }
    } else {
        showInvalid("Không tìm thấy chứng chỉ hoặc file đã bị chỉnh sửa!");
        bcStatus.innerHTML = "";
    }
}

let currentViewCertCode = null;

function showValid(cert) {
    currentViewCertCode = cert.CertCode;
    resultBox.className = 'verify-result result-valid';
    document.getElementById('resultIcon').innerHTML = '✅';
    document.getElementById('resultStatus').innerText = 'CHỨNG CHỈ HỢP LỆ';
    document.getElementById('resultStatus').style.color = 'var(--success)';
    
    // Convert to modern HTML structure
    document.getElementById('resultDetails').innerHTML = `
      <div class="detail-row"><span>📋 Mã chứng chỉ</span><strong>${cert.CertCode}</strong></div>
      <div class="detail-row"><span>👤 Người nhận</span><strong>${cert.RecipientName}</strong></div>
      <div class="detail-row"><span>🎓 Khóa học</span><strong>${cert.CourseName}</strong></div>
      <div class="detail-row"><span>🏛️ Đơn vị cấp</span><strong>${cert.IssuerName}</strong></div>
      <div class="detail-row"><span>📅 Ngày cấp</span><strong>${new Date(cert.IssueDate).toLocaleDateString('vi-VN')}</strong></div>
      <div class="detail-row"><span>📄 IPFS</span>
        <a href="https://gateway.pinata.cloud/ipfs/${cert.IpfsCID}" target="_blank" class="ipfs-link">
          Xem file gốc ↗
        </a>
      </div>
      <div class="detail-row"><span>🔐 Mã băm</span>
        <code class="hash-code">${cert.FileHash.substring(0, 30)}...</code>
        <button onclick="copyToClipboard('${cert.FileHash}')" class="btn-copy">📋</button>
      </div>
    `;
    
    if(CONTRACT_ADDRESS !== "0xYourDeployedContractAddressHere") {
        document.getElementById('blockchainStatus').innerHTML = 'Đã xác minh toàn vẹn dữ liệu trên Blockchain.';
    }
    showHistoryButton();
}

function showInvalid(msg, certCode = null) {
    currentViewCertCode = certCode;
    
    const isRevoked = msg.includes('Thu Hồi') || msg.toLowerCase().includes('revoked');
    resultBox.className = 'verify-result ' + (isRevoked ? 'result-revoked' : 'result-invalid');
    
    document.getElementById('resultIcon').innerHTML = isRevoked ? '🚫' : '❌';
    document.getElementById('resultStatus').innerText = isRevoked ? 'CHỨNG CHỈ ĐÃ BỊ THU HỒI' : 'CHỨNG CHỈ KHÔNG HỢP LỆ';
    document.getElementById('resultStatus').style.color = 'var(--danger)';
    
    document.getElementById('resultDetails').innerHTML = `<p class="result-desc">${msg}</p>`;
    
    if(certCode) showHistoryButton();
    else hideHistoryButton();
}

function showHistoryButton() {
    const btn = document.getElementById('btnViewHistory');
    if(btn) {
        btn.style.display = 'block';
        document.getElementById('historyBox').style.display = 'none';
        
        // Remove old listener
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', async () => {
            newBtn.innerText = 'Đang tải...';
            try {
                const res = await fetch(`/verification-history/${currentViewCertCode}`);
                const data = await res.json();
                if(data.success) {
                    const list = document.getElementById('historyList');
                    list.innerHTML = '';
                    if(data.history.length === 0) {
                        list.innerHTML = '<li style="color:var(--text-muted)">Chưa có lượt xác thực nào trước đây.</li>';
                    } else {
                        data.history.forEach(h => {
                            const date = new Date(h.VerifyTime).toLocaleString('vi-VN');
                            const statusStr = h.IsSuccess ? '<span style="color:var(--success)">Hợp lệ</span>' : '<span style="color:var(--danger)">Không hợp lệ</span>';
                            list.innerHTML += `<li style="margin-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 5px;">
                                <small style="color:var(--text-muted)">${date}</small><br/>
                                Kết quả: <strong>${statusStr}</strong> | IP: ${h.IPAddress || 'N/A'}
                            </li>`;
                        });
                    }
                    document.getElementById('historyBox').style.display = 'block';
                    newBtn.style.display = 'none';
                }
            } catch(e) { console.error(e); }
            newBtn.innerText = 'Xem Lịch Sử Xác Thực';
        });
    }
}

function hideHistoryButton() {
    if(document.getElementById('btnViewHistory')) document.getElementById('btnViewHistory').style.display = 'none';
    if(document.getElementById('historyBox')) document.getElementById('historyBox').style.display = 'none';
}

// --- ADMIN LOGIC ---
const btnConnectWallet = document.getElementById('btnConnectWallet');
if (btnConnectWallet) {
    btnConnectWallet.addEventListener('click', async () => {
        if (!window.ethereum) return alert("Vui lòng cài đặt ví MetaMask!");
        try {
            const accounts = await provider.send("eth_requestAccounts", []);
            signer = await provider.getSigner();
            contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
            document.getElementById('walletAddressDisplay').innerText = accounts[0];
            document.getElementById('walletAddressDisplay').style.color = 'var(--success)';
        } catch (err) {
            console.error(err);
        }
    });
}

// Issue Flow
const issueForm = document.getElementById('issueForm');
let pendingCertData = null;

if (issueForm) {
    issueForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btnPrepare = document.getElementById('btnPrepareIssue');
        const btnSign = document.getElementById('btnSignMetaMask');
        const status = document.getElementById('issueStatus');
        
        btnPrepare.disabled = true;
        btnPrepare.innerText = 'Đang xử lý Upload IPFS...';
        status.innerHTML = '';

        const formData = new FormData();
        formData.append('recipientName', document.getElementById('recipientName').value);
        formData.append('courseName', document.getElementById('courseName').value);
        formData.append('certCode', document.getElementById('certCode').value);
        formData.append('issuerName', document.getElementById('issuerName').value);
        formData.append('certFile', document.getElementById('certPdf').files[0]);

        try {
            const res = await fetch('/admin/prepare-issue', {
                method: 'POST',
                body: formData
            });
            const data = await res.json();
            
            if (data.success) {
                pendingCertData = {
                    certCode: formData.get('certCode'),
                    recipientName: formData.get('recipientName'),
                    courseName: formData.get('courseName'),
                    issuerName: formData.get('issuerName'),
                    ipfsCID: data.ipfsCID,
                    fileHash: data.hash
                };
                
                status.innerHTML = `<span style="color:var(--success)">Upload thành công! Hash: ${data.hash.substring(0,20)}...</span>`;
                btnPrepare.style.display = 'none';
                btnSign.disabled = false;
            } else {
                status.innerHTML = `<span style="color:var(--danger)">Lỗi: ${data.message}</span>`;
                btnPrepare.disabled = false;
                btnPrepare.innerText = 'B1: Chuẩn bị & Upload IPFS';
            }
        } catch (err) {
            console.error(err);
            btnPrepare.disabled = false;
            btnPrepare.innerText = 'B1: Chuẩn bị & Upload IPFS';
        }
    });

    document.getElementById('btnSignMetaMask').addEventListener('click', async () => {
        if (!signer) return alert("Vui lòng kết nối MetaMask trước!");
        const status = document.getElementById('issueStatus');
        const btnSign = document.getElementById('btnSignMetaMask');
        
        try {
            btnSign.disabled = true;
            btnSign.innerText = 'Đang chờ ký...';
            
            // Call Smart Contract
            if(CONTRACT_ADDRESS !== "0xYourDeployedContractAddressHere") {
                const tx = await contract.issueCertificate(pendingCertData.fileHash, pendingCertData.issuerName);
                status.innerHTML = `<span style="color:orange">Đang đợi giao dịch Blockchain (Tx: ${tx.hash.substring(0,10)}...)</span>`;
                await tx.wait(); // Wait for confirmation
            }
            
            // Save to DB
            status.innerHTML = `<span style="color:orange">Giao dịch thành công! Đang lưu CSDL...</span>`;
            const res = await fetch('/admin/save-certificate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(pendingCertData)
            });
            const data = await res.json();
            
            if (data.success) {
                alert("Cấp chứng chỉ thành công!");
                window.location.reload();
            } else {
                status.innerHTML = `<span style="color:var(--danger)">Lỗi lưu CSDL!</span>`;
            }
        } catch (err) {
            console.error(err);
            status.innerHTML = `<span style="color:var(--danger)">Lỗi MetaMask: Giao dịch bị từ chối hoặc thất bại.</span>`;
            btnSign.disabled = false;
            btnSign.innerText = 'B2: Ký Giao Dịch (MetaMask)';
        }
    });
}

// Revoke Logic
document.querySelectorAll('.btn-revoke').forEach(btn => {
    btn.addEventListener('click', async (e) => {
        if (!signer) return alert("Vui lòng kết nối MetaMask trước!");
        if (!confirm("Bạn có chắc muốn THU HỒI chứng chỉ này?")) return;
        
        const hash = e.target.getAttribute('data-hash');
        try {
            e.target.disabled = true;
            e.target.innerText = 'Đang ký...';
            
            if(CONTRACT_ADDRESS !== "0xYourDeployedContractAddressHere") {
                const tx = await contract.revokeCertificate(hash);
                await tx.wait();
            }
            
            const res = await fetch('/admin/revoke-certificate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fileHash: hash })
            });
            
            if ((await res.json()).success) {
                alert("Thu hồi thành công!");
                window.location.reload();
            }
        } catch (err) {
            console.error(err);
            alert("Lỗi khi thu hồi!");
            e.target.disabled = false;
            e.target.innerText = 'Thu Hồi';
        }
    });
});

// QR Code Logic
const qrModal = document.getElementById('qrModal');
if (qrModal) {
    document.querySelectorAll('.btn-qr').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const code = e.target.getAttribute('data-code');
            const url = window.location.origin + "/?cert=" + code;
            
            document.getElementById('qrcode').innerHTML = '';
            new QRCode(document.getElementById('qrcode'), {
                text: url,
                width: 200,
                height: 200
            });
            document.getElementById('qrLink').innerText = url;
            qrModal.style.display = 'block';
        });
    });

    document.querySelector('.close').addEventListener('click', () => qrModal.style.display = 'none');
    window.addEventListener('click', (e) => {
        if (e.target == qrModal) qrModal.style.display = 'none';
    });
}

// Check URL for cert parameter to auto search
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const certCode = urlParams.get('cert');
    if (certCode && document.getElementById('certCodeInput')) {
        document.getElementById('certCodeInput').value = certCode;
        document.getElementById('verifyCodeForm').dispatchEvent(new Event('submit'));
    }
});

// ============================================================
// UI HELPERS (Added for new frontend integration)
// ============================================================
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        alert("Đã copy: " + text.substring(0, 20) + "...");
    }).catch(err => {
        console.error('Không thể copy: ', err);
    });
}

function switchVerifyTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));
    
    const btn = document.getElementById(tabId + '-btn');
    const pane = document.getElementById(tabId + '-pane');
    if (btn) btn.classList.add('active');
    if (pane) pane.classList.add('active');
}

function updateFileLabel(inputId, dropId) {
    const input = document.getElementById(inputId);
    const file = input.files[0];
    if (!file) return;
    const nameLabel = document.getElementById('verify-file-name') || document.getElementById('pdf-file-name');
    if (nameLabel) nameLabel.textContent = '📎 ' + file.name;
}

function handleVerifyFileDrop(event) {
    event.preventDefault();
    document.getElementById('file-drop-verify').classList.remove('dragover');
    const file = event.dataTransfer.files[0];
    if (!file || file.type !== 'application/pdf') { alert('Chỉ chấp nhận file PDF!'); return; }
    
    const input = document.getElementById('certFileInput');
    if(input) {
        const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
        updateFileLabel('certFileInput', 'file-drop-verify');
    }
}

function handleIssueDrop(event) {
    event.preventDefault();
    document.getElementById('file-drop-issue').classList.remove('dragover');
    const file = event.dataTransfer.files[0];
    if (!file || file.type !== 'application/pdf') { alert('Chỉ chấp nhận file PDF!'); return; }
    
    const input = document.getElementById('certPdf');
    if(input) {
        const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
        onPDFSelected();
    }
}

function onPDFSelected() {
    updateFileLabel('certPdf', 'file-drop-issue');
}

let qrScanner = null;
function toggleQRScanner() {
    const container = document.getElementById("qr-scanner-container");
    if (!container) return;
    
    if (qrScanner) {
        qrScanner.clear();
        qrScanner = null;
        container.style.display = "none";
        document.getElementById("btn-scan-qr").innerHTML = "📷 Bật Camera Quét QR";
        return;
    }
    
    container.style.display = "block";
    document.getElementById("btn-scan-qr").innerHTML = "⏹ Dừng quét";
    
    if(typeof Html5QrcodeScanner !== "undefined") {
        qrScanner = new Html5QrcodeScanner("qr-reader", {
            fps: 10,
            qrbox: { width: 250, height: 250 }
        });
        
        qrScanner.render(
            (decodedText) => {
                let certId = decodedText;
                try {
                    const url = new URL(decodedText);
                    const paramCertId = url.searchParams.get("cert") || url.searchParams.get("certId");
                    if (paramCertId) certId = paramCertId;
                } catch(e) {}
                
                const input = document.getElementById("certCodeInput");
                if (input) {
                    input.value = certId;
                    switchVerifyTab("tab-id");
                    document.getElementById('verifyCodeForm').dispatchEvent(new Event('submit'));
                }
                toggleQRScanner();
            },
            () => {}
        );
    } else {
        alert("Thư viện QR Scanner chưa được tải.");
        toggleQRScanner();
    }
}
