import os
import re

p = r"fatura_app.js"
with open(p, "r", encoding="utf-8") as f:
    code = f.read()

code = code.replace("JSON.parse(localStorage.getItem('FinDash_CustomCategories')) || {};", "{};")
code = code.replace("JSON.parse(localStorage.getItem('FinDash_NuBankParcelas')) || [];", "[];")
code = code.replace("parseFloat(localStorage.getItem('FinDash_CardLimit')) || 0", "0")
code = code.replace("JSON.parse(localStorage.getItem('FinDash_HistoryData')) || [];", "[];")

cloud_load_code = """
window.smplsCloudLoad = function(dataPackage) {
    if(!dataPackage) return;
    if(dataPackage.categories) customCategoryDB = dataPackage.categories;
    if(dataPackage.history) {
        globalHistoryReports = dataPackage.history;
        activeHistoryMonths = globalHistoryReports.map(r => r.periodoInfo);
    }
    if(dataPackage.nubankParcels) {
        savedNubankParcels = dataPackage.nubankParcels;
    }
    
    // Attempt to load the most recent month as active faturaData if nothing is loaded yet
    if(globalHistoryReports.length > 0 && (!faturaData.currentInvoice || faturaData.currentInvoice.length === 0)) {
        faturaData = JSON.parse(JSON.stringify(globalHistoryReports[globalHistoryReports.length - 1]));
        if(!faturaData.cartoes) faturaData.cartoes = {};
    }
    
    _initFatura();
    aggregateGlobalFaturaData();
    calculateTotals();
    renderDynamicCards();
    updateHistoryCharts();
};
"""
code = code.replace("let faturaInitDone = false;", cloud_load_code + "\nlet faturaInitDone = false;")

code = code.replace("localStorage.setItem('FinDash_NuBankParcelas', JSON.stringify(savedNubankParcels));", """
    if(window.smplsCloudSave) window.smplsCloudSave({ nubankParcels: savedNubankParcels });
""")
code = code.replace("localStorage.setItem('FinDash_CardLimit', extractedLimit.toString());", "//")

code = code.replace("localStorage.setItem('FinDash_HistoryData', JSON.stringify(globalHistoryReports));", """
    if(window.smplsCloudSave) {
        window.smplsCloudSave({ history: globalHistoryReports });
    }
""")

code = code.replace("localStorage.setItem('FinDash_CustomCategories', JSON.stringify(customCategoryDB));", """
    if(window.smplsCloudSave) {
        window.smplsCloudSave({ categories: customCategoryDB });
    }
""")

code = code.replace("document.addEventListener('DOMContentLoaded', _initFatura);", "")

with open(p, "w", encoding="utf-8") as f:
    f.write(code)

print("sync ok")
