import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const HISTORY_KEY = "@carga_alivio_history";
const COLORS = {
  navy: "#10243A",
  navy2: "#183650",
  blue: "#2476D2",
  teal: "#11A99A",
  bg: "#F3F6FA",
  card: "#FFFFFF",
  text: "#172B40",
  muted: "#718096",
  line: "#E4EAF1",
  paleBlue: "#EAF2FC",
  paleTeal: "#E6F7F4",
  red: "#D94B55",
};
const number = (value) => {
  const parsed = Number(String(value ?? "").trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
};
const average = (items) =>
  items.length ? items.reduce((total, item) => total + item, 0) / items.length : 0;
const formatTime = (milliseconds) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours, minutes, rest].map((part) => String(part).padStart(2, "0")).join(":");
};
const formatNumber = (value, decimals = 2) =>
  Number(value || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

function PrimaryButton({ title, onPress, secondary = false, danger = false, disabled = false }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.buttonSecondary,
        danger && styles.buttonDanger,
        disabled && styles.buttonDisabled,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.buttonSecondaryText, danger && styles.buttonDangerText]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

function Field({ label, value, onChangeText, placeholder = "Digite aqui", suffix, hint }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          placeholderTextColor="#A4AFBC"
          style={styles.input}
          selectTextOnFocus
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function SectionTitle({ eyebrow, title, description }) {
  return (
    <View style={styles.sectionHeading}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.sectionTitle}>{title}</Text>
      {description ? <Text style={styles.sectionDescription}>{description}</Text> : null}
    </View>
  );
}

function ResultMetric({ label, value, detail, accent = "blue" }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, accent === "teal" && { color: COLORS.teal }]}>{value}</Text>
      {detail ? <Text style={styles.metricDetail}>{detail}</Text> : null}
    </View>
  );
}

export default function App() {
  const [page, setPage] = useState("home");

  // Calculadora de potência
  const [supply, setSupply] = useState("tri");
  const [voltage, setVoltage] = useState("220");
  const [current, setCurrent] = useState("");
  const [powerFactor, setPowerFactor] = useState("0,85");
  const [workHours, setWorkHours] = useState("8");
  const [workDays, setWorkDays] = useState("22");

  // Ensaio de carga e alívio
  const [cycleTarget, setCycleTarget] = useState(10);
  const [phase, setPhase] = useState("");
  const [phaseStartedAt, setPhaseStartedAt] = useState(0);
  const [elapsedBeforePause, setElapsedBeforePause] = useState(0);
  const [paused, setPaused] = useState(false);
  const [clockNow, setClockNow] = useState(Date.now());
  const [loadTimes, setLoadTimes] = useState([]);
  const [unloadTimes, setUnloadTimes] = useState([]);
  const [loadPower, setLoadPower] = useState("");
  const [unloadPower, setUnloadPower] = useState("");
  const [dailyHours, setDailyHours] = useState("8");
  const [monthlyDays, setMonthlyDays] = useState("22");
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(HISTORY_KEY)
      .then((stored) => {
        if (!active || !stored) return;
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map((item, index) => ({
            ...item,
            id: item.id || `legacy-${index}-${String(item.date || "registro").replace(/[^0-9]/g, "")}`,
            cycles: item.cycles || 10,
          }));
          setHistory(migrated);
          if (migrated.some((item, index) => item.id !== parsed[index]?.id)) {
            AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(migrated)).catch(() => {});
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!phase || paused) return undefined;
    const interval = setInterval(() => setClockNow(Date.now()), 200);
    return () => clearInterval(interval);
  }, [phase, paused]);

  const activePower = useMemo(() => {
    const multiplier = supply === "tri" ? Math.sqrt(3) : 1;
    return (multiplier * number(voltage) * number(current) * number(powerFactor)) / 1000;
  }, [supply, voltage, current, powerFactor]);

  const dailyConsumption = activePower * number(workHours);
  const monthlyPowerConsumption = dailyConsumption * number(workDays);

  const averageLoad = average(loadTimes);
  const averageUnload = average(unloadTimes);
  const monthlyEstimate = useMemo(() => {
    const totalCycleTime = averageLoad + averageUnload;
    if (totalCycleTime <= 0) return 0;
    const averageDemand =
      (number(loadPower) * averageLoad + number(unloadPower) * averageUnload) / totalCycleTime;
    return averageDemand * number(dailyHours) * number(monthlyDays);
  }, [loadPower, unloadPower, averageLoad, averageUnload, dailyHours, monthlyDays]);

  const currentElapsed = paused
    ? elapsedBeforePause
    : elapsedBeforePause + (phase ? Math.max(0, clockNow - phaseStartedAt) : 0);

  function validatePowerInputs() {
    if (number(voltage) <= 0 || number(current) <= 0) {
      Alert.alert("Dados incompletos", "Informe uma tensão e uma corrente maiores que zero.");
      return false;
    }
    if (number(powerFactor) <= 0 || number(powerFactor) > 1) {
      Alert.alert("Fator de potência inválido", "Use um valor maior que zero e menor ou igual a 1.");
      return false;
    }
    if (number(workHours) <= 0 || number(workHours) > 24) {
      Alert.alert("Horas inválidas", "Informe as horas trabalhadas por dia (máximo de 24).");
      return false;
    }
    if (number(workDays) <= 0 || number(workDays) > 31) {
      Alert.alert("Dias inválidos", "Informe de 1 a 31 dias trabalhados por mês.");
      return false;
    }
    return true;
  }

  function startTest() {
    setLoadTimes([]);
    setUnloadTimes([]);
    setLoadPower("");
    setUnloadPower("");
    setElapsedBeforePause(0);
    setPaused(false);
    setClockNow(Date.now());
    setPhaseStartedAt(Date.now());
    setPhase("load");
    setPage("timer");
  }

  function advancePhase() {
    if (!phase || paused) return;
    const now = Date.now();
    const duration = elapsedBeforePause + Math.max(0, now - phaseStartedAt);

    if (phase === "load") {
      setLoadTimes((previous) => [...previous, duration]);
      setPhase("unload");
    } else {
      const nextUnloadTimes = [...unloadTimes, duration];
      setUnloadTimes(nextUnloadTimes);
      if (nextUnloadTimes.length >= cycleTarget) {
        setPhase("");
        setPaused(false);
        setPage("result");
        return;
      }
      setPhase("load");
    }
    setElapsedBeforePause(0);
    setPhaseStartedAt(now);
    setClockNow(now);
  }

  function togglePause() {
    const now = Date.now();
    if (paused) {
      setPhaseStartedAt(now);
      setClockNow(now);
      setPaused(false);
    } else {
      setElapsedBeforePause((previous) => previous + Math.max(0, now - phaseStartedAt));
      setPaused(true);
    }
  }

  function cancelTest() {
    Alert.alert("Cancelar ensaio?", "Os tempos registrados nesta sessão serão descartados.", [
      { text: "Continuar ensaio", style: "cancel" },
      {
        text: "Cancelar ensaio",
        style: "destructive",
        onPress: () => {
          setPhase("");
          setPaused(false);
          setElapsedBeforePause(0);
          setPage("home");
        },
      },
    ]);
  }

  async function saveResult() {
    if (number(loadPower) < 0 || number(unloadPower) < 0) {
      Alert.alert("Potência inválida", "As potências não podem ser negativas.");
      return;
    }
    if (number(dailyHours) <= 0 || number(dailyHours) > 24 || number(monthlyDays) <= 0 || number(monthlyDays) > 31) {
      Alert.alert("Jornada inválida", "Confira as horas por dia e os dias trabalhados no mês.");
      return;
    }
    const record = {
      id: String(Date.now()),
      date: new Date().toLocaleString("pt-BR"),
      cycles: cycleTarget,
      avgLoad: averageLoad,
      avgUnload: averageUnload,
      monthly: monthlyEstimate,
      loadPower: number(loadPower),
      unloadPower: number(unloadPower),
      dailyHours: number(dailyHours),
      monthlyDays: number(monthlyDays),
    };
    const updated = [record, ...history].slice(0, 100);
    try {
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      setHistory(updated);
      Alert.alert("Ensaio salvo", "O resultado foi registrado no histórico do aparelho.");
      setPage("home");
    } catch {
      Alert.alert("Não foi possível salvar", "Verifique o espaço disponível no aparelho e tente novamente.");
    }
  }

  async function deleteHistoryItem(id) {
    Alert.alert("Excluir registro?", "Este ensaio será removido do histórico.", [
      { text: "Manter", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          const updated = history.filter((item) => item.id !== id);
          try {
            await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
            setHistory(updated);
          } catch {
            Alert.alert("Erro", "Não foi possível atualizar o histórico.");
          }
        },
      },
    ]);
  }

  function clearHistory() {
    if (!history.length) return;
    Alert.alert("Apagar todo o histórico?", "Esta ação não poderá ser desfeita.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Apagar tudo",
        style: "destructive",
        onPress: async () => {
          try {
            await AsyncStorage.removeItem(HISTORY_KEY);
            setHistory([]);
          } catch {
            Alert.alert("Erro", "Não foi possível apagar o histórico.");
          }
        },
      },
    ]);
  }

  function goHome() {
    if (phase) {
      cancelTest();
      return;
    }
    setPage("home");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.topBar}>
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>CA</Text></View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandTitle}>CARGA <Text style={styles.brandAmp}>&</Text> ALÍVIO</Text>
            <Text style={styles.brandSubtitle}>GESTÃO DE COMPRESSORES</Text>
          </View>
          {page !== "home" ? (
            <TouchableOpacity onPress={goHome} style={styles.backButton}>
              <Text style={styles.backButtonText}>Início</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {page === "home" && (
          <>
            <View style={styles.welcomeCard}>
              <Text style={styles.welcomeEyebrow}>FERRAMENTAS DE ANÁLISE</Text>
              <Text style={styles.welcomeTitle}>Mais controle. Menos desperdício.</Text>
              <Text style={styles.welcomeDescription}>
                Calcule o consumo elétrico e avalie o comportamento do compressor nos ciclos de carga e alívio.
              </Text>
              <View style={styles.welcomePill}><Text style={styles.welcomePillText}>●  Pronto para um novo ensaio</Text></View>
            </View>

            <Text style={styles.homeSectionLabel}>SELECIONE UMA FERRAMENTA</Text>
            <TouchableOpacity style={styles.featureCard} activeOpacity={0.86} onPress={() => setPage("power")}>
              <View style={[styles.featureIcon, { backgroundColor: COLORS.paleBlue }]}>
                <Text style={styles.featureIconText}>⚡</Text>
              </View>
              <View style={styles.featureBody}>
                <Text style={styles.featureTitle}>Potência e consumo</Text>
                <Text style={styles.featureDescription}>Estime kW, consumo diário e mensal.</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.featureCard} activeOpacity={0.86} onPress={startTest}>
              <View style={[styles.featureIcon, { backgroundColor: COLORS.paleTeal }]}>
                <Text style={styles.featureIconText}>◷</Text>
              </View>
              <View style={styles.featureBody}>
                <Text style={styles.featureTitle}>Ensaio de carga e alívio</Text>
                <Text style={styles.featureDescription}>Cronometre os ciclos e estime a energia.</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.featureCard} activeOpacity={0.86} onPress={() => setPage("history")}>
              <View style={[styles.featureIcon, { backgroundColor: "#F0ECFA" }]}>
                <Text style={styles.featureIconText}>▤</Text>
              </View>
              <View style={styles.featureBody}>
                <Text style={styles.featureTitle}>Histórico de ensaios</Text>
                <Text style={styles.featureDescription}>{history.length} registro(s) salvo(s) neste aparelho.</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>

            <View style={styles.tipCard}>
              <Text style={styles.tipTitle}>Dica de medição</Text>
              <Text style={styles.tipText}>Faça o ensaio com o compressor em condição normal de operação e evite interromper o ciclo durante a coleta.</Text>
            </View>
          </>
        )}

        {page === "power" && (
          <>
            <SectionTitle
              eyebrow="CALCULADORA ELÉTRICA"
              title="Potência e consumo"
              description="Informe os dados da alimentação do motor para estimar a energia utilizada."
            />
            <Text style={styles.fieldLabel}>Tipo de alimentação</Text>
            <View style={styles.segmentRow}>
              <TouchableOpacity onPress={() => setSupply("bi")} style={[styles.segment, supply === "bi" && styles.segmentActive]}>
                <Text style={[styles.segmentText, supply === "bi" && styles.segmentTextActive]}>Bifásico</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setSupply("tri")} style={[styles.segment, supply === "tri" && styles.segmentActive]}>
                <Text style={[styles.segmentText, supply === "tri" && styles.segmentTextActive]}>Trifásico</Text>
              </TouchableOpacity>
            </View>
            <Field label="Tensão da alimentação" value={voltage} onChangeText={setVoltage} suffix="V" />
            <Field label="Corrente do motor" value={current} onChangeText={setCurrent} suffix="A" />
            <Field label="Fator de potência (FP)" value={powerFactor} onChangeText={setPowerFactor} hint="Exemplo: 0,85. Consulte a placa ou medição do motor." />
            <View style={styles.divider} />
            <Text style={styles.fieldLabel}>Jornada de trabalho</Text>
            <View style={styles.twoColumns}>
              <View style={styles.column}><Field label="Horas por dia" value={workHours} onChangeText={setWorkHours} suffix="h" /></View>
              <View style={styles.column}><Field label="Dias por mês" value={workDays} onChangeText={setWorkDays} suffix="dias" /></View>
            </View>
            <View style={styles.resultPanel}>
              <Text style={styles.resultPanelEyebrow}>RESULTADO ESTIMADO</Text>
              <Text style={styles.resultMain}>{formatNumber(activePower)} <Text style={styles.resultUnit}>kW</Text></Text>
              <Text style={styles.resultCaption}>Potência ativa calculada</Text>
              <View style={styles.resultDivider} />
              <View style={styles.resultRow}>
                <View><Text style={styles.resultSmallLabel}>Consumo diário</Text><Text style={styles.resultSmallValue}>{formatNumber(dailyConsumption)} kWh</Text></View>
                <View><Text style={styles.resultSmallLabel}>Consumo mensal</Text><Text style={styles.resultSmallValue}>{formatNumber(monthlyPowerConsumption)} kWh</Text></View>
              </View>
            </View>
            <Text style={styles.formulaNote}>
              {supply === "tri"
                ? "Fórmula trifásica equilibrada: √3 × tensão de linha × corrente de linha × FP."
                : "Fórmula bifásica simplificada: tensão × corrente × FP."}
            </Text>
            <PrimaryButton title="Validar dados" onPress={() => validatePowerInputs() && Alert.alert("Dados válidos", "Confira se tensão, corrente e fator de potência correspondem às medições do motor.")} />
            <PrimaryButton title="Voltar ao início" secondary onPress={() => setPage("home")} />
          </>
        )}

        {page === "timer" && (
          <>
            <SectionTitle
              eyebrow="CRONÔMETRO DE ENSAIO"
              title="Carga e alívio"
              description="Alterne entre as etapas conforme o compressor entra em carga e em alívio."
            />
            <View style={styles.cycleSelectorCard}>
              <Text style={styles.fieldLabel}>Quantidade de ciclos</Text>
              <View style={styles.segmentRow}>
                {[5, 10, 15, 20].map((count) => (
                  <TouchableOpacity key={count} disabled={!!phase} onPress={() => setCycleTarget(count)} style={[styles.cycleOption, cycleTarget === count && styles.cycleOptionActive]}>
                    <Text style={[styles.cycleOptionText, cycleTarget === count && styles.cycleOptionTextActive]}>{count}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.hint}>Padrão: 10 ciclos. A quantidade fica bloqueada após o início do ensaio.</Text>
            </View>

            <View style={[styles.timerCard, phase === "load" ? styles.timerLoad : styles.timerUnload]}>
              <Text style={styles.timerEyebrow}>ETAPA ATUAL</Text>
              <Text style={styles.timerPhase}>{phase === "load" ? "CARGA" : "ALÍVIO"}</Text>
              <Text style={styles.timerClock}>{formatTime(currentElapsed)}</Text>
              <Text style={styles.timerStatus}>{paused ? "ENSAIO PAUSADO" : "CRONOMETRANDO"}</Text>
              <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(100, (unloadTimes.length / cycleTarget) * 100)}%` }]} /></View>
              <Text style={styles.timerProgress}>Ciclos completos: {unloadTimes.length} de {cycleTarget}</Text>
            </View>
            <PrimaryButton title={phase === "load" ? "Finalizar carga  →  Iniciar alívio" : "Finalizar alívio  →  Próximo ciclo"} onPress={advancePhase} disabled={paused} />
            <PrimaryButton title={paused ? "Continuar cronômetro" : "Pausar cronômetro"} secondary onPress={togglePause} />
            <View style={styles.cycleListCard}>
              <Text style={styles.fieldLabel}>Tempos registrados</Text>
              {loadTimes.length === 0 ? <Text style={styles.emptyText}>Os tempos aparecerão aqui ao finalizar cada etapa.</Text> : loadTimes.map((time, index) => (
                <View style={styles.cycleRow} key={index}>
                  <Text style={styles.cycleName}>Ciclo {index + 1}</Text>
                  <Text style={styles.cycleValue}>Carga {formatTime(time)}</Text>
                  <Text style={styles.cycleValue}>{unloadTimes[index] !== undefined ? `Alívio ${formatTime(unloadTimes[index])}` : "Alívio em andamento"}</Text>
                </View>
              ))}
            </View>
            <PrimaryButton title="Cancelar ensaio" secondary onPress={cancelTest} />
          </>
        )}

        {page === "result" && (
          <>
            <SectionTitle eyebrow="ANÁLISE CONCLUÍDA" title="Resultado do ensaio" description={`Resumo dos ${cycleTarget} ciclos registrados.`} />
            <View style={styles.metricsGrid}>
              <ResultMetric label="Média em carga" value={formatTime(averageLoad)} detail="Tempo médio por ciclo" />
              <ResultMetric label="Média em alívio" value={formatTime(averageUnload)} detail="Tempo médio por ciclo" accent="teal" />
            </View>
            <View style={styles.resultPanel}>
              <Text style={styles.resultPanelEyebrow}>DISTRIBUIÇÃO DO TEMPO</Text>
              <View style={styles.distributionBar}>
                <View style={[styles.distributionLoad, { flex: Math.max(averageLoad, 0.01) }]} />
                <View style={[styles.distributionUnload, { flex: Math.max(averageUnload, 0.01) }]} />
              </View>
              <View style={styles.legendRow}>
                <Text style={styles.legendText}>● Carga {formatNumber((averageLoad / Math.max(1, averageLoad + averageUnload)) * 100, 1)}%</Text>
                <Text style={styles.legendText}>● Alívio {formatNumber((averageUnload / Math.max(1, averageLoad + averageUnload)) * 100, 1)}%</Text>
              </View>
            </View>
            <SectionTitle title="Estimativa de energia" description="Informe a potência consumida em cada etapa e a jornada diária." />
            <Field label="Potência durante a carga" value={loadPower} onChangeText={setLoadPower} suffix="kW" />
            <Field label="Potência durante o alívio" value={unloadPower} onChangeText={setUnloadPower} suffix="kW" />
            <View style={styles.twoColumns}>
              <View style={styles.column}><Field label="Horas por dia" value={dailyHours} onChangeText={setDailyHours} suffix="h" /></View>
              <View style={styles.column}><Field label="Dias por mês" value={monthlyDays} onChangeText={setMonthlyDays} suffix="dias" /></View>
            </View>
            <View style={styles.monthlyCard}>
              <Text style={styles.monthlyLabel}>CONSUMO MENSAL ESTIMADO</Text>
              <Text style={styles.monthlyValue}>{formatNumber(monthlyEstimate, 1)} <Text style={styles.monthlyUnit}>kWh/mês</Text></Text>
              <Text style={styles.monthlyHint}>Estimativa baseada na proporção média dos tempos em carga e alívio.</Text>
            </View>
            <PrimaryButton title="Salvar ensaio no histórico" onPress={saveResult} />
            <PrimaryButton title="Descartar resultado" secondary onPress={() => setPage("home")} />
          </>
        )}

        {page === "history" && (
          <>
            <SectionTitle eyebrow="REGISTROS LOCAIS" title="Histórico de ensaios" description="Os registros ficam armazenados somente neste aparelho." />
            {history.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>▤</Text>
                <Text style={styles.emptyTitle}>Nenhum ensaio salvo</Text>
                <Text style={styles.emptyText}>Depois de concluir um ensaio, salve o resultado para consultá-lo aqui.</Text>
              </View>
            ) : (
              history.map((item) => (
                <View style={styles.historyCard} key={item.id}>
                  <View style={styles.historyHeader}>
                    <Text style={styles.historyDate}>{item.date}</Text>
                    <TouchableOpacity onPress={() => deleteHistoryItem(item.id)}><Text style={styles.deleteText}>Excluir</Text></TouchableOpacity>
                  </View>
                  <Text style={styles.historyHeadline}>{item.cycles || 10} ciclos registrados</Text>
                  <View style={styles.historyStats}>
                    <View><Text style={styles.historyLabel}>Carga média</Text><Text style={styles.historyValue}>{formatTime(item.avgLoad)}</Text></View>
                    <View><Text style={styles.historyLabel}>Alívio médio</Text><Text style={styles.historyValue}>{formatTime(item.avgUnload)}</Text></View>
                    <View><Text style={styles.historyLabel}>Consumo mensal</Text><Text style={styles.historyValue}>{formatNumber(item.monthly, 1)} kWh</Text></View>
                  </View>
                </View>
              ))
            )}
            {history.length > 0 ? <PrimaryButton title="Apagar todo o histórico" secondary onPress={clearHistory} /> : null}
            <PrimaryButton title="Voltar ao início" secondary onPress={() => setPage("home")} />
          </>
        )}

        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <Text style={styles.footerBrand}>Vanin Eureka</Text>
          <Text style={styles.footerCaption}>FERRAMENTAS INTELIGENTES</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scrollContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 28 },
  topBar: { flexDirection: "row", alignItems: "center", marginBottom: 22 },
  brandMark: { width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.navy, alignItems: "center", justifyContent: "center", marginRight: 11 },
  brandMarkText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900", letterSpacing: -0.5 },
  brandTextWrap: { flex: 1 },
  brandTitle: { color: COLORS.navy, fontSize: 19, fontWeight: "900", letterSpacing: 0.4 },
  brandAmp: { color: COLORS.teal },
  brandSubtitle: { color: COLORS.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1.5, marginTop: 2 },
  backButton: { backgroundColor: "#E7EDF4", paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10 },
  backButtonText: { color: COLORS.navy, fontSize: 12, fontWeight: "800" },
  welcomeCard: { backgroundColor: COLORS.navy, padding: 23, borderRadius: 22, marginBottom: 25, overflow: "hidden" },
  welcomeEyebrow: { color: "#8FB8E7", fontSize: 10, fontWeight: "900", letterSpacing: 1.8, marginBottom: 12 },
  welcomeTitle: { color: "#FFFFFF", fontSize: 27, lineHeight: 33, fontWeight: "900", maxWidth: 270 },
  welcomeDescription: { color: "#D0DCE8", fontSize: 13, lineHeight: 20, marginTop: 11 },
  welcomePill: { alignSelf: "flex-start", backgroundColor: "#24445F", borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7, marginTop: 18 },
  welcomePillText: { color: "#AEE6DD", fontSize: 10, fontWeight: "800" },
  homeSectionLabel: { color: COLORS.muted, fontSize: 10, fontWeight: "900", letterSpacing: 1.4, marginBottom: 10 },
  featureCard: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.card, borderRadius: 17, padding: 15, marginBottom: 11, borderWidth: 1, borderColor: COLORS.line },
  featureIcon: { width: 47, height: 47, borderRadius: 14, alignItems: "center", justifyContent: "center", marginRight: 13 },
  featureIconText: { fontSize: 23, color: COLORS.navy },
  featureBody: { flex: 1 },
  featureTitle: { color: COLORS.text, fontSize: 15, fontWeight: "900" },
  featureDescription: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  chevron: { color: "#9AA9B8", fontSize: 27, marginLeft: 8 },
  tipCard: { backgroundColor: "#FFF8E9", borderRadius: 15, padding: 15, marginTop: 7, borderWidth: 1, borderColor: "#F4E8CB" },
  tipTitle: { color: "#866328", fontWeight: "900", fontSize: 12, marginBottom: 5 },
  tipText: { color: "#8D7954", fontSize: 11, lineHeight: 17 },
  sectionHeading: { marginBottom: 19 },
  eyebrow: { color: COLORS.teal, fontSize: 10, fontWeight: "900", letterSpacing: 1.5, marginBottom: 7 },
  sectionTitle: { color: COLORS.navy, fontSize: 26, fontWeight: "900", letterSpacing: -0.5 },
  sectionDescription: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 6 },
  field: { marginTop: 10, marginBottom: 5, flex: 1 },
  fieldLabel: { color: "#34485F", fontWeight: "800", fontSize: 12, marginBottom: 7 },
  inputWrap: { minHeight: 49, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DDE5ED", borderRadius: 12, flexDirection: "row", alignItems: "center" },
  input: { flex: 1, paddingHorizontal: 13, paddingVertical: 11, color: COLORS.text, fontSize: 16, fontWeight: "600" },
  suffix: { color: COLORS.muted, fontSize: 12, fontWeight: "800", paddingHorizontal: 13 },
  hint: { color: "#8996A5", fontSize: 10, lineHeight: 15, marginTop: 5 },
  segmentRow: { flexDirection: "row", gap: 8, marginTop: 5, marginBottom: 8 },
  segment: { flex: 1, borderRadius: 11, paddingVertical: 12, alignItems: "center", backgroundColor: "#E8EDF3", borderWidth: 1, borderColor: "#E8EDF3" },
  segmentActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  segmentText: { color: "#63758A", fontWeight: "800", fontSize: 12 },
  segmentTextActive: { color: "#FFFFFF" },
  divider: { height: 1, backgroundColor: COLORS.line, marginVertical: 18 },
  twoColumns: { flexDirection: "row", gap: 12 },
  column: { flex: 1 },
  resultPanel: { backgroundColor: COLORS.navy, borderRadius: 18, padding: 19, marginTop: 19, marginBottom: 10 },
  resultPanelEyebrow: { color: "#91B5D8", fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  resultMain: { color: "#FFFFFF", fontSize: 35, fontWeight: "900", marginTop: 7 },
  resultUnit: { color: "#A9C9E8", fontSize: 18 },
  resultCaption: { color: "#B7C8D8", fontSize: 11, marginTop: 1 },
  resultDivider: { height: 1, backgroundColor: "#34506B", marginVertical: 16 },
  resultRow: { flexDirection: "row", justifyContent: "space-between" },
  resultSmallLabel: { color: "#AFC0D0", fontSize: 10, marginBottom: 5 },
  resultSmallValue: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  formulaNote: { color: COLORS.muted, fontSize: 10, lineHeight: 16, marginVertical: 8 },
  button: { backgroundColor: COLORS.blue, minHeight: 49, borderRadius: 13, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 13, marginTop: 9 },
  buttonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900", textAlign: "center" },
  buttonSecondary: { backgroundColor: "#E7EDF4" },
  buttonSecondaryText: { color: COLORS.navy },
  buttonDanger: { backgroundColor: "#FCEBEC" },
  buttonDangerText: { color: COLORS.red },
  buttonDisabled: { opacity: 0.45 },
  cycleSelectorCard: { backgroundColor: COLORS.card, borderRadius: 15, borderWidth: 1, borderColor: COLORS.line, padding: 14, marginBottom: 13 },
  cycleOption: { flex: 1, borderRadius: 9, backgroundColor: "#EDF1F5", paddingVertical: 10, alignItems: "center" },
  cycleOptionActive: { backgroundColor: COLORS.teal },
  cycleOptionText: { color: COLORS.muted, fontWeight: "900", fontSize: 13 },
  cycleOptionTextActive: { color: "#FFFFFF" },
  timerCard: { borderRadius: 22, padding: 23, alignItems: "center", marginBottom: 10 },
  timerLoad: { backgroundColor: COLORS.navy },
  timerUnload: { backgroundColor: "#126A67" },
  timerEyebrow: { color: "#B7D0E7", fontSize: 9, fontWeight: "900", letterSpacing: 2 },
  timerPhase: { color: "#FFFFFF", fontSize: 27, fontWeight: "900", marginTop: 7 },
  timerClock: { color: "#FFFFFF", fontSize: 43, fontWeight: "900", fontVariant: ["tabular-nums"], marginVertical: 10, letterSpacing: 1 },
  timerStatus: { color: "#C3D7E8", fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  progressTrack: { height: 6, width: "100%", backgroundColor: "#FFFFFF30", borderRadius: 8, marginTop: 19, overflow: "hidden" },
  progressFill: { height: 6, backgroundColor: "#70D8C8", borderRadius: 8 },
  timerProgress: { color: "#D3E0EB", fontSize: 10, marginTop: 9, fontWeight: "700" },
  cycleListCard: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.line, borderRadius: 15, padding: 14, marginTop: 15 },
  emptyText: { color: COLORS.muted, fontSize: 11, lineHeight: 17 },
  cycleRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.line },
  cycleName: { color: COLORS.navy, fontWeight: "900", fontSize: 11, marginBottom: 4 },
  cycleValue: { color: COLORS.muted, fontSize: 10, marginTop: 2 },
  metricsGrid: { flexDirection: "row", gap: 10, marginBottom: 8 },
  metricCard: { flex: 1, backgroundColor: COLORS.card, borderRadius: 15, borderWidth: 1, borderColor: COLORS.line, padding: 13 },
  metricLabel: { color: COLORS.muted, fontSize: 10, fontWeight: "800" },
  metricValue: { color: COLORS.blue, fontSize: 19, fontWeight: "900", marginTop: 9 },
  metricDetail: { color: "#98A4B1", fontSize: 9, marginTop: 5 },
  distributionBar: { height: 11, borderRadius: 9, flexDirection: "row", overflow: "hidden", marginTop: 15 },
  distributionLoad: { backgroundColor: COLORS.blue },
  distributionUnload: { backgroundColor: COLORS.teal },
  legendRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  legendText: { color: COLORS.muted, fontSize: 9, fontWeight: "700" },
  monthlyCard: { backgroundColor: COLORS.paleTeal, borderRadius: 17, borderWidth: 1, borderColor: "#CDEDE7", padding: 18, marginTop: 16, marginBottom: 7 },
  monthlyLabel: { color: "#27877E", fontSize: 9, fontWeight: "900", letterSpacing: 1.3 },
  monthlyValue: { color: "#116E67", fontSize: 28, fontWeight: "900", marginTop: 8 },
  monthlyUnit: { fontSize: 13, fontWeight: "800" },
  monthlyHint: { color: "#548F89", fontSize: 10, lineHeight: 15, marginTop: 7 },
  emptyCard: { backgroundColor: COLORS.card, borderRadius: 17, padding: 24, alignItems: "center", borderWidth: 1, borderColor: COLORS.line },
  emptyIcon: { fontSize: 30, color: "#A8B5C3", marginBottom: 8 },
  emptyTitle: { color: COLORS.navy, fontSize: 15, fontWeight: "900", marginBottom: 6 },
  historyCard: { backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, padding: 15, marginBottom: 11 },
  historyHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  historyDate: { color: COLORS.muted, fontSize: 10, fontWeight: "700" },
  deleteText: { color: COLORS.red, fontSize: 10, fontWeight: "900", padding: 5 },
  historyHeadline: { color: COLORS.navy, fontSize: 15, fontWeight: "900", marginTop: 10, marginBottom: 12 },
  historyStats: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: COLORS.line, paddingTop: 11, gap: 5 },
  historyLabel: { color: COLORS.muted, fontSize: 9, marginBottom: 5 },
  historyValue: { color: COLORS.text, fontSize: 11, fontWeight: "900" },
  footer: { alignItems: "center", marginTop: 30, paddingTop: 5, paddingBottom: 7 },
  footerLine: { height: 1, backgroundColor: "#DDE5ED", width: "38%", marginBottom: 13 },
  footerBrand: { color: COLORS.navy, fontSize: 13, fontWeight: "900", letterSpacing: 1.1 },
  footerCaption: { color: "#9AA7B5", fontSize: 8, fontWeight: "800", letterSpacing: 1.8, marginTop: 4 },
});
